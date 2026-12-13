pragma solidity 0.8.28;

import {FHE, ebool, euint8, euint64} from "@fhevm/solidity/lib/FHE.sol";

library WhotShoe {
    bytes internal constant PACK = hex"010203040507080a0b0c0d0e111213141517181a1b1c1d1e21222325272a2b2d2e31323335373a3b3d3e414243444547486060606060";

    struct Bag {
        euint64[7] words;
        ebool fair;
        uint8 left;
    }

    function fill(Bag storage bag) internal {
        for (uint8 word; word < 7; ++word) {
            uint64 packed;
            for (uint8 lane; lane < 8 && word * 8 + lane < PACK.length; ++lane) {
                packed |= uint64(uint8(PACK[word * 8 + lane])) << (lane * 8);
            }
            bag.words[word] = FHE.allowThis(FHE.asEuint64(packed));
        }
        bag.fair = FHE.allowThis(FHE.asEbool(true));
        bag.left = uint8(PACK.length);
    }

    function indexFor(Bag storage bag, uint8 count) private returns (euint8) {
        euint64 draw = FHE.randEuint64();
        uint64 tail = uint64((uint256(1) << 64) % count);
        if (tail != 0) bag.fair = FHE.allowThis(FHE.and(bag.fair, FHE.le(draw, type(uint64).max - tail)));
        return FHE.asEuint8(FHE.rem(draw, uint64(count)));
    }

    function take(Bag storage bag) internal returns (euint8 card) {
        uint8 last = bag.left - 1;
        euint8 pick = indexFor(bag, bag.left);
        euint8 bank = FHE.shr(pick, uint8(3));
        euint8 offset = FHE.shl(FHE.and(pick, uint8(7)), uint8(3));
        ebool[7] memory chosen;
        euint64 word = bag.words[0];
        for (uint8 index; index <= last / 8; ++index) {
            chosen[index] = FHE.eq(bank, index);
            if (index != 0) word = FHE.select(chosen[index], bag.words[index], word);
        }
        card = FHE.asEuint8(FHE.shr(word, offset));
        euint8 end = FHE.asEuint8(FHE.shr(bag.words[last / 8], uint8((last % 8) * 8)));
        euint64 patch = FHE.xor(word, FHE.shl(FHE.asEuint64(FHE.xor(card, end)), offset));
        for (uint8 index; index <= last / 8; ++index) bag.words[index] = FHE.allowThis(FHE.select(chosen[index], patch, bag.words[index]));
        bag.left = last;
    }
}
