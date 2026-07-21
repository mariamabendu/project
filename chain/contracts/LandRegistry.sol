// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/**
 * @title  LandRegistry
 * @notice DLVS — Digital Land Verification System
 *
 * This contract is the on-chain trust layer for the Ministry of Lands.
 * Physical certificates are still issued by the Ministry off-chain.
 * This contract stores their cryptographic fingerprints (SHA-256 hashes)
 * so that buyers can verify a seller's document before paying.
 *
 * ── Two-phase flow ────────────────────────────────────────────────────────────
 *  Phase 1 (Ministry):  anchorCertificate()  — registry officer anchors the
 *                       SHA-256 hash of a newly issued land certificate.
 *  Phase 2 (Buyer):     verifyDocument()     — anyone supplies a hash and gets
 *                       a boolean match result + parcel metadata.
 *
 * ── Additional operations ─────────────────────────────────────────────────────
 *  transferOwnership()   — Ministry-approved ownership change after a sale.
 *  addLien()             — Record a financial charge against a parcel.
 *  releaseLien()         — Clear a lien (only the lien holder can release).
 *  fileDispute()         — Anyone can file a dispute (stores IPFS evidence hash).
 *  resolveDispute()      — Ministry resolves a dispute.
 *  updateCertificate()   — Ministry updates the certificate hash (e.g. reissue).
 *  setOfficer()          — Owner grants/revokes Ministry officer status.
 */
contract LandRegistry {

    // ── Roles ────────────────────────────────────────────────────────────────

    address public owner;           // Contract deployer (Registry Authority)

    mapping(address => bool) public isOfficer; // Ministry officers who can anchor records

    modifier onlyOwner() {
        require(msg.sender == owner, "LandRegistry: not owner");
        _;
    }

    modifier onlyOfficer() {
        require(isOfficer[msg.sender] || msg.sender == owner, "LandRegistry: not officer");
        _;
    }

    // ── Data structures ──────────────────────────────────────────────────────

    enum ParcelStatus { Pending, Verified, Disputed, Transferred }

    struct Parcel {
        string  parcelId;       // e.g. "SL-2940"
        address ownerAddress;   // Ethereum address of current owner (optional — can be zero)
        string  ownerName;      // Human-readable name from Ministry records
        string  location;       // Physical description / GPS reference
        bytes32 certHash;       // SHA-256 of the Ministry-issued certificate (bytes32)
        string  ipfsCid;        // IPFS CID of the certificate document (optional)
        ParcelStatus status;
        uint256 registeredAt;
        uint256 updatedAt;
        bool    exists;
    }

    struct Lien {
        address lienholder;
        string  description;    // e.g. "Bank mortgage — GTBank #2023-001"
        uint256 amount;         // in wei; 0 if amount is off-chain
        bool    active;
        uint256 createdAt;
    }

    struct Dispute {
        address filer;
        string  description;
        string  evidenceCid;    // IPFS CID of evidence uploaded via Pinata
        bool    resolved;
        string  resolutionNote;
        uint256 filedAt;
        uint256 resolvedAt;
    }

    // parcelId (string key) → Parcel
    mapping(string => Parcel) private _parcels;

    // parcelId → array of Liens
    mapping(string => Lien[]) private _liens;

    // parcelId → array of Disputes
    mapping(string => Dispute[]) private _disputes;

    // ── Events ───────────────────────────────────────────────────────────────

    event OfficerSet(address indexed account, bool granted);

    event CertificateAnchored(
        string  indexed parcelId,
        bytes32         certHash,
        string          ownerName,
        address indexed anchoredBy,
        uint256         timestamp
    );

    event CertificateUpdated(
        string  indexed parcelId,
        bytes32         oldHash,
        bytes32         newHash,
        address indexed updatedBy,
        uint256         timestamp
    );

    event OwnershipTransferred(
        string  indexed parcelId,
        address indexed fromAddress,
        address indexed toAddress,
        string          toName,
        uint256         timestamp
    );

    event LienAdded(
        string  indexed parcelId,
        uint256         lienIndex,
        address indexed lienholder,
        string          description,
        uint256         timestamp
    );

    event LienReleased(
        string  indexed parcelId,
        uint256         lienIndex,
        address indexed releasedBy,
        uint256         timestamp
    );

    event DisputeFiled(
        string  indexed parcelId,
        uint256         disputeIndex,
        address indexed filer,
        string          evidenceCid,
        uint256         timestamp
    );

    event DisputeResolved(
        string  indexed parcelId,
        uint256         disputeIndex,
        address indexed resolvedBy,
        string          note,
        uint256         timestamp
    );

    event VerificationAttempt(
        string  indexed parcelId,
        bytes32         submittedHash,
        bool            matched,
        address indexed verifier,
        uint256         timestamp
    );

    // ── Constructor ──────────────────────────────────────────────────────────

    constructor() {
        owner = msg.sender;
        isOfficer[msg.sender] = true; // deployer is automatically an officer
    }

    // ── Role management ──────────────────────────────────────────────────────

    /**
     * @notice Grant or revoke Ministry officer status.
     * @param account The address to update.
     * @param granted True to grant, false to revoke.
     */
    function setOfficer(address account, bool granted) external onlyOwner {
        require(account != address(0), "LandRegistry: zero address");
        isOfficer[account] = granted;
        emit OfficerSet(account, granted);
    }

    // ── Phase 1: Anchor certificate ──────────────────────────────────────────

    /**
     * @notice Ministry officer anchors the SHA-256 fingerprint of a land certificate.
     *
     * @param parcelId      Unique parcel identifier (e.g. "SL-2940").
     * @param ownerName     Name of the registered owner as on the certificate.
     * @param ownerAddress  Ethereum address of the owner (pass address(0) if not applicable).
     * @param location      Physical location description.
     * @param certHash      SHA-256 hash of the certificate document as bytes32.
     * @param ipfsCid       IPFS CID from Pinata where the document is pinned (empty string if not used).
     */
    function anchorCertificate(
        string  calldata parcelId,
        string  calldata ownerName,
        address          ownerAddress,
        string  calldata location,
        bytes32          certHash,
        string  calldata ipfsCid
    ) external onlyOfficer {
        require(bytes(parcelId).length > 0,  "LandRegistry: empty parcelId");
        require(bytes(ownerName).length > 0, "LandRegistry: empty ownerName");
        require(certHash != bytes32(0),       "LandRegistry: empty certHash");
        require(!_parcels[parcelId].exists,   "LandRegistry: parcel already registered - use updateCertificate");

        _parcels[parcelId] = Parcel({
            parcelId:     parcelId,
            ownerAddress: ownerAddress,
            ownerName:    ownerName,
            location:     location,
            certHash:     certHash,
            ipfsCid:      ipfsCid,
            status:       ParcelStatus.Verified,
            registeredAt: block.timestamp,
            updatedAt:    block.timestamp,
            exists:       true
        });

        emit CertificateAnchored(parcelId, certHash, ownerName, msg.sender, block.timestamp);
    }

    /**
     * @notice Ministry officer updates the certificate hash for an existing parcel
     *         (e.g. reissued certificate after a correction).
     */
    function updateCertificate(
        string  calldata parcelId,
        bytes32          newHash,
        string  calldata newIpfsCid
    ) external onlyOfficer {
        Parcel storage p = _getParcel(parcelId);
        require(newHash != bytes32(0), "LandRegistry: empty hash");

        bytes32 old = p.certHash;
        p.certHash  = newHash;
        p.ipfsCid   = newIpfsCid;
        p.updatedAt = block.timestamp;

        emit CertificateUpdated(parcelId, old, newHash, msg.sender, block.timestamp);
    }

    // ── Phase 2: Public verification ─────────────────────────────────────────

    /**
     * @notice Anyone (buyer) can verify whether a document hash matches the
     *         Ministry-registered fingerprint.
     *
     * @param  parcelId      The parcel ID printed on the seller's certificate.
     * @param  submittedHash SHA-256 hash of the certificate the buyer received.
     * @return matched       True if the hashes match.
     * @return ownerName     Registered owner name (useful for UI display).
     * @return status        Current parcel status.
     */
    function verifyDocument(
        string  calldata parcelId,
        bytes32          submittedHash
    ) external returns (bool matched, string memory ownerName, ParcelStatus status) {
        require(_parcels[parcelId].exists, "LandRegistry: parcel not found");

        Parcel storage p = _parcels[parcelId];
        matched   = (p.certHash == submittedHash);
        ownerName = p.ownerName;
        status    = p.status;

        emit VerificationAttempt(parcelId, submittedHash, matched, msg.sender, block.timestamp);
    }

    /**
     * @notice Read-only version of verifyDocument — no gas cost for static calls.
     */
    function verifyDocumentView(
        string  calldata parcelId,
        bytes32          submittedHash
    ) external view returns (bool matched, string memory ownerName, ParcelStatus status) {
        require(_parcels[parcelId].exists, "LandRegistry: parcel not found");
        Parcel storage p = _parcels[parcelId];
        matched   = (p.certHash == submittedHash);
        ownerName = p.ownerName;
        status    = p.status;
    }

    // ── Ownership transfer ───────────────────────────────────────────────────

    /**
     * @notice Ministry officer records an ownership transfer after a completed sale.
     *         The new certificate hash must be provided (Ministry reissues the title
     *         in the new owner's name — a new fingerprint is anchored simultaneously).
     *
     * @param parcelId        The parcel being transferred.
     * @param newOwnerAddress Ethereum address of the new owner.
     * @param newOwnerName    New owner's name as it will appear on the new certificate.
     * @param newCertHash     SHA-256 of the new certificate issued to the buyer.
     * @param newIpfsCid      IPFS CID of the new certificate (empty if not applicable).
     */
    function transferOwnership(
        string  calldata parcelId,
        address          newOwnerAddress,
        string  calldata newOwnerName,
        bytes32          newCertHash,
        string  calldata newIpfsCid
    ) external onlyOfficer {
        Parcel storage p = _getParcel(parcelId);
        require(p.status != ParcelStatus.Disputed, "LandRegistry: parcel is disputed");
        require(bytes(newOwnerName).length > 0,     "LandRegistry: empty owner name");
        require(newCertHash != bytes32(0),            "LandRegistry: empty cert hash");
        require(!_hasActiveLien(parcelId),            "LandRegistry: parcel has active lien");

        address prevAddress = p.ownerAddress;

        p.ownerAddress = newOwnerAddress;
        p.ownerName    = newOwnerName;
        p.certHash     = newCertHash;
        p.ipfsCid      = newIpfsCid;
        p.status       = ParcelStatus.Transferred;
        p.updatedAt    = block.timestamp;

        emit OwnershipTransferred(parcelId, prevAddress, newOwnerAddress, newOwnerName, block.timestamp);
        emit CertificateAnchored(parcelId, newCertHash, newOwnerName, msg.sender, block.timestamp);
    }

    // ── Lien registry ────────────────────────────────────────────────────────

    /**
     * @notice Register a financial charge (lien) against a parcel.
     *         Blocks ownership transfer until released.
     *
     * @param parcelId    The parcel to encumber.
     * @param description Human-readable description of the lien.
     * @param amount      Amount in wei (0 if the financial amount is managed off-chain).
     */
    function addLien(
        string  calldata parcelId,
        string  calldata description,
        uint256          amount
    ) external onlyOfficer {
        _getParcel(parcelId); // reverts if not found
        require(bytes(description).length > 0, "LandRegistry: empty description");

        _liens[parcelId].push(Lien({
            lienholder:  msg.sender,
            description: description,
            amount:      amount,
            active:      true,
            createdAt:   block.timestamp
        }));

        uint256 idx = _liens[parcelId].length - 1;
        emit LienAdded(parcelId, idx, msg.sender, description, block.timestamp);
    }

    /**
     * @notice Release an active lien.
     *         Only the original lienholder or the contract owner can release.
     */
    function releaseLien(string calldata parcelId, uint256 lienIndex) external {
        _getParcel(parcelId);
        require(lienIndex < _liens[parcelId].length, "LandRegistry: invalid lien index");

        Lien storage lien = _liens[parcelId][lienIndex];
        require(lien.active, "LandRegistry: lien already released");
        require(
            msg.sender == lien.lienholder || msg.sender == owner,
            "LandRegistry: not lienholder"
        );

        lien.active = false;
        emit LienReleased(parcelId, lienIndex, msg.sender, block.timestamp);
    }

    // ── Dispute management ───────────────────────────────────────────────────

    /**
     * @notice File a dispute against a parcel.
     *         Anyone can file — the evidence should be uploaded to IPFS via Pinata
     *         and the resulting CID supplied here.
     *
     * @param parcelId    The parcel under dispute.
     * @param description Summary of the claim.
     * @param evidenceCid IPFS CID of the evidence document (from Pinata upload).
     */
    function fileDispute(
        string calldata parcelId,
        string calldata description,
        string calldata evidenceCid
    ) external {
        Parcel storage p = _getParcel(parcelId);
        require(bytes(description).length > 0, "LandRegistry: empty description");

        _disputes[parcelId].push(Dispute({
            filer:          msg.sender,
            description:    description,
            evidenceCid:    evidenceCid,
            resolved:       false,
            resolutionNote: "",
            filedAt:        block.timestamp,
            resolvedAt:     0
        }));

        p.status    = ParcelStatus.Disputed;
        p.updatedAt = block.timestamp;

        uint256 idx = _disputes[parcelId].length - 1;
        emit DisputeFiled(parcelId, idx, msg.sender, evidenceCid, block.timestamp);
    }

    /**
     * @notice Ministry officer resolves a dispute.
     *
     * @param parcelId       The disputed parcel.
     * @param disputeIndex   Index in the disputes array.
     * @param note           Resolution note / ruling summary.
     * @param clearDisputed  Set to true to restore the parcel to Verified status.
     */
    function resolveDispute(
        string  calldata parcelId,
        uint256          disputeIndex,
        string  calldata note,
        bool             clearDisputed
    ) external onlyOfficer {
        _getParcel(parcelId);
        require(disputeIndex < _disputes[parcelId].length, "LandRegistry: invalid dispute index");

        Dispute storage d = _disputes[parcelId][disputeIndex];
        require(!d.resolved, "LandRegistry: dispute already resolved");

        d.resolved       = true;
        d.resolutionNote = note;
        d.resolvedAt     = block.timestamp;

        if (clearDisputed) {
            // Only clear if no other open disputes remain
            bool hasOtherOpen = false;
            for (uint256 i = 0; i < _disputes[parcelId].length; i++) {
                if (i != disputeIndex && !_disputes[parcelId][i].resolved) {
                    hasOtherOpen = true;
                    break;
                }
            }
            if (!hasOtherOpen) {
                _parcels[parcelId].status    = ParcelStatus.Verified;
                _parcels[parcelId].updatedAt = block.timestamp;
            }
        }

        emit DisputeResolved(parcelId, disputeIndex, msg.sender, note, block.timestamp);
    }

    // ── View functions ───────────────────────────────────────────────────────

    /** @notice Fetch full parcel details. */
    function getParcel(string calldata parcelId)
        external view
        returns (
            string  memory pid,
            address        ownerAddress,
            string  memory ownerName,
            string  memory location,
            bytes32        certHash,
            string  memory ipfsCid,
            ParcelStatus   status,
            uint256        registeredAt,
            uint256        updatedAt
        )
    {
        Parcel storage p = _getParcel(parcelId);
        return (
            p.parcelId,
            p.ownerAddress,
            p.ownerName,
            p.location,
            p.certHash,
            p.ipfsCid,
            p.status,
            p.registeredAt,
            p.updatedAt
        );
    }

    /** @notice Check whether a parcel ID is registered. */
    function parcelExists(string calldata parcelId) external view returns (bool) {
        return _parcels[parcelId].exists;
    }

    /** @notice Get number of liens on a parcel. */
    function lienCount(string calldata parcelId) external view returns (uint256) {
        return _liens[parcelId].length;
    }

    /** @notice Get a specific lien. */
    function getLien(string calldata parcelId, uint256 index)
        external view
        returns (address lienholder, string memory description, uint256 amount, bool active, uint256 createdAt)
    {
        require(index < _liens[parcelId].length, "LandRegistry: invalid lien index");
        Lien storage l = _liens[parcelId][index];
        return (l.lienholder, l.description, l.amount, l.active, l.createdAt);
    }

    /** @notice Returns true if the parcel has at least one active lien. */
    function hasActiveLien(string calldata parcelId) external view returns (bool) {
        return _hasActiveLien(parcelId);
    }

    /** @notice Get number of disputes on a parcel. */
    function disputeCount(string calldata parcelId) external view returns (uint256) {
        return _disputes[parcelId].length;
    }

    /** @notice Get a specific dispute. */
    function getDispute(string calldata parcelId, uint256 index)
        external view
        returns (
            address filer,
            string  memory description,
            string  memory evidenceCid,
            bool    resolved,
            string  memory resolutionNote,
            uint256 filedAt,
            uint256 resolvedAt
        )
    {
        require(index < _disputes[parcelId].length, "LandRegistry: invalid dispute index");
        Dispute storage d = _disputes[parcelId][index];
        return (d.filer, d.description, d.evidenceCid, d.resolved, d.resolutionNote, d.filedAt, d.resolvedAt);
    }

    // ── Internal helpers ─────────────────────────────────────────────────────

    function _getParcel(string calldata parcelId) internal view returns (Parcel storage) {
        require(_parcels[parcelId].exists, "LandRegistry: parcel not found");
        return _parcels[parcelId];
    }

    function _hasActiveLien(string calldata parcelId) internal view returns (bool) {
        Lien[] storage liens = _liens[parcelId];
        for (uint256 i = 0; i < liens.length; i++) {
            if (liens[i].active) return true;
        }
        return false;
    }
}
