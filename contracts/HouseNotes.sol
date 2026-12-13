pragma solidity 0.8.28;

import {FHE, euint8} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

contract HouseNotes is ZamaEthereumConfig {
    struct Edition {
        euint8 handle;
        uint64 publishedBlock;
        uint8 index;
    }

    error SepoliaOnly();
    error WrongDay();
    error AlreadyDrawn();
    error NotPending();
    error InvalidNote();

    mapping(uint32 => Edition) public editions;
    event Drawn(uint32 indexed day, bytes32 handle);
    event Published(uint32 indexed day, uint8 index);

    constructor() {
        if (block.chainid != 11155111) revert SepoliaOnly();
    }

    function draw(uint32 day) external {
        uint256 today = block.timestamp / 1 days;
        if (day != today && day != today + 1) revert WrongDay();
        Edition storage edition = editions[day];
        if (FHE.isInitialized(edition.handle)) revert AlreadyDrawn();
        euint8 handle = FHE.randEuint8(8);
        edition.handle = handle;
        FHE.allowThis(handle);
        FHE.makePubliclyDecryptable(handle);
        emit Drawn(day, FHE.toBytes32(handle));
    }

    function publish(uint32 day, bytes calldata encodedIndex, bytes calldata proof) external {
        Edition storage edition = editions[day];
        if (!FHE.isInitialized(edition.handle) || edition.publishedBlock != 0) revert NotPending();
        bytes32[] memory handles = new bytes32[](1);
        handles[0] = FHE.toBytes32(edition.handle);
        FHE.checkSignatures(handles, encodedIndex, proof);
        uint8 index = abi.decode(encodedIndex, (uint8));
        if (index >= 8) revert InvalidNote();
        edition.index = index;
        edition.publishedBlock = uint64(block.number);
        emit Published(day, index);
    }
}
