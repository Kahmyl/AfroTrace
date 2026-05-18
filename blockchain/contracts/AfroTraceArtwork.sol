// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {ERC2981} from "@openzeppelin/contracts/token/common/ERC2981.sol";
import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {ERC721URIStorage} from "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";

contract AfroTraceArtwork is ERC721URIStorage, ERC2981, AccessControl {
    bytes32 public constant MINTER_ROLE = keccak256("MINTER_ROLE");

    uint256 private _nextTokenId;

    struct ArtworkProvenance {
        address creator;
        bytes32 metadataHash;
        uint96 royaltyBps;
        uint256 mintedAt;
    }

    mapping(uint256 tokenId => ArtworkProvenance) private _provenance;
    mapping(address creator => bool) public registeredCreators;

    event CreatorRegistered(address indexed creator);

    event ArtworkMinted(
        uint256 indexed tokenId,
        address indexed creator,
        address indexed owner,
        string metadataURI,
        bytes32 metadataHash,
        uint96 royaltyBps
    );

    event MetadataAnchored(uint256 indexed tokenId, bytes32 indexed metadataHash, string metadataURI);

    constructor(address admin) ERC721("AfroTrace Artwork", "AFTA") {
        require(admin != address(0), "invalid admin");
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        _grantRole(MINTER_ROLE, admin);
    }

    function registerCreator(address creator) external onlyRole(MINTER_ROLE) {
        _registerCreator(creator);
    }

    function mintArtwork(
        address to,
        address creator,
        string calldata metadataURI,
        bytes32 metadataHash,
        uint96 royaltyBps
    ) external onlyRole(MINTER_ROLE) returns (uint256) {
        require(to != address(0), "invalid owner");
        require(creator != address(0), "invalid creator");
        require(bytes(metadataURI).length > 0, "missing metadata URI");
        require(metadataHash != bytes32(0), "missing metadata hash");
        require(royaltyBps <= 1_000, "royalty too high");

        if (!registeredCreators[creator]) {
            _registerCreator(creator);
        }

        uint256 tokenId = _nextTokenId;
        _nextTokenId++;
        _safeMint(to, tokenId);
        _setTokenURI(tokenId, metadataURI);
        _setTokenRoyalty(tokenId, creator, royaltyBps);
        _provenance[tokenId] = ArtworkProvenance({
            creator: creator,
            metadataHash: metadataHash,
            royaltyBps: royaltyBps,
            mintedAt: block.timestamp
        });

        emit ArtworkMinted(tokenId, creator, to, metadataURI, metadataHash, royaltyBps);
        emit MetadataAnchored(tokenId, metadataHash, metadataURI);

        return tokenId;
    }

    function getProvenance(uint256 tokenId) external view returns (address creator, bytes32 metadataHash, uint96 royaltyBps, uint256 mintedAt) {
        _requireOwned(tokenId);
        ArtworkProvenance memory provenance = _provenance[tokenId];
        return (provenance.creator, provenance.metadataHash, provenance.royaltyBps, provenance.mintedAt);
    }

    function _registerCreator(address creator) private {
        require(creator != address(0), "invalid creator");
        registeredCreators[creator] = true;
        emit CreatorRegistered(creator);
    }

    function supportsInterface(bytes4 interfaceId) public view override(ERC721URIStorage, ERC2981, AccessControl) returns (bool) {
        return super.supportsInterface(interfaceId);
    }
}
