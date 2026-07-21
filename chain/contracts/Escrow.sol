// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "./LandRegistry.sol";

/**
 * @title  Escrow
 * @notice DLVS Sale Escrow — locks buyer funds until all conditions are met.
 *
 * Flow:
 *  1. Buyer calls createEscrow() with parcel ID + seller address, sending ETH.
 *  2. The contract checks via LandRegistry that:
 *       a. The parcel exists and is not disputed.
 *       b. There are no active liens.
 *       c. The certificate hash the buyer verified off-chain matches the ledger.
 *  3. Once the Ministry officer calls confirmTransfer() (which also updates the
 *     LandRegistry ownership record), funds are released to the seller.
 *  4. If any check fails or either party cancels before confirmation, the buyer
 *     can call refund() to reclaim their ETH.
 *
 * The escrow itself does NOT move land — it coordinates payment release with
 * the on-chain ownership update executed by a Ministry officer.
 */
contract Escrow {

    // ── Types ────────────────────────────────────────────────────────────────

    enum EscrowStatus { Open, Confirmed, Released, Refunded, Cancelled }

    struct EscrowRecord {
        string       parcelId;
        address      buyer;
        address      seller;
        uint256      amount;           // ETH locked (in wei)
        bytes32      certHashAtCreate; // Hash buyer verified — must match registry
        EscrowStatus status;
        uint256      createdAt;
        uint256      expiresAt;        // Buyer can refund after this timestamp if not confirmed
        uint256      settledAt;
    }

    // ── State ────────────────────────────────────────────────────────────────

    LandRegistry public immutable registry;
    address       public immutable authority;  // Registry owner — can force-cancel

    uint256 public nextId;
    mapping(uint256 => EscrowRecord) public escrows;

    // parcelId → active escrow ID (0 = none); prevents double-escrow on same parcel
    mapping(string => uint256) private _activeEscrow; // 0 means none (IDs start at 1)

    // ── Events ───────────────────────────────────────────────────────────────

    event EscrowCreated(
        uint256 indexed escrowId,
        string  indexed parcelId,
        address indexed buyer,
        address         seller,
        uint256         amount,
        uint256         expiresAt
    );

    event EscrowConfirmed(uint256 indexed escrowId, address indexed confirmedBy, uint256 timestamp);
    event EscrowReleased(uint256 indexed escrowId, address indexed seller, uint256 amount, uint256 timestamp);
    event EscrowRefunded(uint256 indexed escrowId, address indexed buyer, uint256 amount, uint256 timestamp);
    event EscrowCancelled(uint256 indexed escrowId, address indexed cancelledBy, uint256 timestamp);

    // ── Modifiers ────────────────────────────────────────────────────────────

    modifier onlyAuthority() {
        require(msg.sender == authority, "Escrow: not authority");
        _;
    }

    modifier onlyOfficer() {
        require(registry.isOfficer(msg.sender) || msg.sender == authority, "Escrow: not officer");
        _;
    }

    // ── Constructor ──────────────────────────────────────────────────────────

    /**
     * @param registryAddress  Deployed LandRegistry contract address.
     * @param authorityAddress Registry authority / contract owner address.
     */
    constructor(address registryAddress, address authorityAddress) {
        require(registryAddress  != address(0), "Escrow: zero registry");
        require(authorityAddress != address(0), "Escrow: zero authority");
        registry  = LandRegistry(registryAddress);
        authority = authorityAddress;
        nextId    = 1;
    }

    // ── Create escrow ────────────────────────────────────────────────────────

    /**
     * @notice Buyer creates an escrow for a land sale.
     *
     * The buyer must have independently verified the certificate via
     * LandRegistry.verifyDocumentView() and supply the same hash here.
     * If the hash doesn't match the ledger at creation time, the call reverts.
     *
     * @param parcelId        The parcel being purchased.
     * @param seller          The seller's address (receives ETH on release).
     * @param certHash        SHA-256 hash of the certificate the buyer received.
     * @param durationSeconds How long (in seconds) to hold funds before buyer can refund.
     *                        Recommended: 7–30 days (604800 – 2592000 seconds).
     */
    function createEscrow(
        string  calldata parcelId,
        address          seller,
        bytes32          certHash,
        uint256          durationSeconds
    ) external payable {
        require(msg.value > 0,                  "Escrow: no ETH sent");
        require(seller != address(0),           "Escrow: zero seller");
        require(seller != msg.sender,           "Escrow: buyer == seller");
        require(durationSeconds >= 1 days,      "Escrow: duration too short (min 1 day)");
        require(durationSeconds <= 365 days,    "Escrow: duration too long (max 1 year)");
        require(certHash != bytes32(0),          "Escrow: empty cert hash");

        // ── Registry checks ──────────────────────────────────────────────────

        require(registry.parcelExists(parcelId),      "Escrow: parcel not registered");
        require(!registry.hasActiveLien(parcelId),    "Escrow: parcel has active lien");

        // Verify the certificate hash matches what the Ministry anchored
        (bool matched, , LandRegistry.ParcelStatus status) =
            registry.verifyDocumentView(parcelId, certHash);
        require(matched,                               "Escrow: cert hash does not match ledger");
        require(
            status != LandRegistry.ParcelStatus.Disputed,
            "Escrow: parcel is under dispute"
        );

        // Prevent a second active escrow on the same parcel
        uint256 existing = _activeEscrow[parcelId];
        if (existing != 0) {
            require(
                escrows[existing].status != EscrowStatus.Open &&
                escrows[existing].status != EscrowStatus.Confirmed,
                "Escrow: parcel already has an active escrow"
            );
        }

        // ── Create record ────────────────────────────────────────────────────

        uint256 id       = nextId++;
        uint256 expires  = block.timestamp + durationSeconds;

        escrows[id] = EscrowRecord({
            parcelId:        parcelId,
            buyer:           msg.sender,
            seller:          seller,
            amount:          msg.value,
            certHashAtCreate: certHash,
            status:          EscrowStatus.Open,
            createdAt:       block.timestamp,
            expiresAt:       expires,
            settledAt:       0
        });

        _activeEscrow[parcelId] = id;

        emit EscrowCreated(id, parcelId, msg.sender, seller, msg.value, expires);
    }

    // ── Confirm (Ministry) ───────────────────────────────────────────────────

    /**
     * @notice Ministry officer confirms the transfer is legally approved.
     *         Calling this releases the funds to the seller.
     *
     *         The officer should call LandRegistry.transferOwnership() in the
     *         same transaction flow (or before) to update the on-chain title.
     *
     * @param escrowId The escrow to confirm and release.
     */
    function confirmTransfer(uint256 escrowId) external onlyOfficer {
        EscrowRecord storage e = _getOpen(escrowId);

        // Re-check lien and dispute status at confirmation time
        require(!registry.hasActiveLien(e.parcelId), "Escrow: lien added after creation");
        (, , LandRegistry.ParcelStatus status) =
            registry.verifyDocumentView(e.parcelId, e.certHashAtCreate);
        require(
            status != LandRegistry.ParcelStatus.Disputed,
            "Escrow: parcel disputed since creation"
        );

        e.status    = EscrowStatus.Released;
        e.settledAt = block.timestamp;
        _activeEscrow[e.parcelId] = 0;

        emit EscrowConfirmed(escrowId, msg.sender, block.timestamp);

        uint256 amount  = e.amount;
        address seller  = e.seller;
        emit EscrowReleased(escrowId, seller, amount, block.timestamp);

        (bool ok, ) = seller.call{value: amount}("");
        require(ok, "Escrow: ETH transfer to seller failed");
    }

    // ── Refund (buyer) ───────────────────────────────────────────────────────

    /**
     * @notice Buyer reclaims their ETH after the escrow expires without confirmation,
     *         or if the parcel enters a disputed state before confirmation.
     *
     * @param escrowId The escrow to refund.
     */
    function refund(uint256 escrowId) external {
        EscrowRecord storage e = _getOpen(escrowId);
        require(msg.sender == e.buyer, "Escrow: not buyer");

        // Buyer can refund if: expired OR parcel became disputed
        (, , LandRegistry.ParcelStatus status) =
            registry.verifyDocumentView(e.parcelId, e.certHashAtCreate);

        bool expired   = block.timestamp > e.expiresAt;
        bool disputed  = (status == LandRegistry.ParcelStatus.Disputed);
        bool hasLien   = registry.hasActiveLien(e.parcelId);

        require(expired || disputed || hasLien, "Escrow: not eligible for refund yet");

        e.status    = EscrowStatus.Refunded;
        e.settledAt = block.timestamp;
        _activeEscrow[e.parcelId] = 0;

        uint256 amount = e.amount;
        emit EscrowRefunded(escrowId, msg.sender, amount, block.timestamp);

        (bool ok, ) = msg.sender.call{value: amount}("");
        require(ok, "Escrow: ETH refund to buyer failed");
    }

    // ── Cancel (authority) ───────────────────────────────────────────────────

    /**
     * @notice Registry authority can cancel any open escrow and return funds to buyer.
     *         Used for edge cases (legal injunction, clerical error, etc.).
     */
    function cancelEscrow(uint256 escrowId) external onlyAuthority {
        EscrowRecord storage e = _getOpen(escrowId);

        e.status    = EscrowStatus.Cancelled;
        e.settledAt = block.timestamp;
        _activeEscrow[e.parcelId] = 0;

        uint256 amount = e.amount;
        address buyer  = e.buyer;

        emit EscrowCancelled(escrowId, msg.sender, block.timestamp);
        emit EscrowRefunded(escrowId, buyer, amount, block.timestamp);

        (bool ok, ) = buyer.call{value: amount}("");
        require(ok, "Escrow: ETH refund on cancel failed");
    }

    // ── View helpers ─────────────────────────────────────────────────────────

    /** @notice Returns the active escrow ID for a parcel (0 = none). */
    function activeEscrowFor(string calldata parcelId) external view returns (uint256) {
        return _activeEscrow[parcelId];
    }

    // ── Internal ─────────────────────────────────────────────────────────────

    function _getOpen(uint256 escrowId) internal view returns (EscrowRecord storage) {
        require(escrowId > 0 && escrowId < nextId, "Escrow: invalid id");
        EscrowRecord storage e = escrows[escrowId];
        require(e.status == EscrowStatus.Open, "Escrow: not open");
        return e;
    }
}
