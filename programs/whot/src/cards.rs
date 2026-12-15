//! The 55-card Whot shoe.
//!
//! A card is one byte: `shape * 16 + number`. The five Whot cards are 80
//! (shape 5, number 0). Keeping the encoding flat means a hand is a `[u8; 12]`
//! and a shape test is a division, which matters because every rule check runs
//! inside the rollup's compute budget.

pub const CIRCLE: u8 = 0;
pub const TRIANGLE: u8 = 1;
pub const CROSS: u8 = 2;
pub const SQUARE: u8 = 3;
pub const STAR: u8 = 4;
pub const WHOT_SHAPE: u8 = 5;

pub const WHOT: u8 = 80;
pub const NO_DEMAND: u8 = 255;

pub const SHOE_LEN: usize = 55;

const CIRCLE_NUMBERS: [u8; 12] = [1, 2, 3, 4, 5, 7, 8, 10, 11, 12, 13, 14];
const TRIANGLE_NUMBERS: [u8; 12] = [1, 2, 3, 4, 5, 7, 8, 10, 11, 12, 13, 14];
const CROSS_NUMBERS: [u8; 9] = [1, 2, 3, 5, 7, 10, 11, 13, 14];
const SQUARE_NUMBERS: [u8; 9] = [1, 2, 3, 5, 7, 10, 11, 13, 14];
const STAR_NUMBERS: [u8; 8] = [1, 2, 3, 4, 5, 7, 8];

pub fn shape(card: u8) -> u8 {
    card / 16
}

pub fn number(card: u8) -> u8 {
    card % 16
}

pub fn build_shoe() -> [u8; SHOE_LEN] {
    let mut shoe = [0u8; SHOE_LEN];
    let mut at = 0usize;
    for number in CIRCLE_NUMBERS {
        shoe[at] = CIRCLE * 16 + number;
        at += 1;
    }
    for number in TRIANGLE_NUMBERS {
        shoe[at] = TRIANGLE * 16 + number;
        at += 1;
    }
    for number in CROSS_NUMBERS {
        shoe[at] = CROSS * 16 + number;
        at += 1;
    }
    for number in SQUARE_NUMBERS {
        shoe[at] = SQUARE * 16 + number;
        at += 1;
    }
    for number in STAR_NUMBERS {
        shoe[at] = STAR * 16 + number;
        at += 1;
    }
    for _ in 0..5 {
        shoe[at] = WHOT;
        at += 1;
    }
    shoe
}

/// Folds the oracle's 32 bytes into one non-zero 64-bit word. The xorshift
/// below is deliberately small: 54 swaps, no allocation, same output on every
/// validator, so anyone can replay the deal from the VRF output.
fn fold(seed: &[u8; 32]) -> u64 {
    let mut word = 0u64;
    for chunk in seed.chunks_exact(8) {
        let mut bytes = [0u8; 8];
        bytes.copy_from_slice(chunk);
        word ^= u64::from_le_bytes(bytes);
    }
    if word == 0 {
        word = 0x9E37_79B9_7F4A_7C15;
    }
    word
}

pub fn shuffle(shoe: &mut [u8; SHOE_LEN], seed: &[u8; 32]) {
    let mut state = fold(seed);
    let mut i = SHOE_LEN - 1;
    while i > 0 {
        state ^= state << 13;
        state ^= state >> 7;
        state ^= state << 17;
        let pick = (state % (i as u64 + 1)) as usize;
        shoe.swap(i, pick);
        i -= 1;
    }
}

pub fn matches(card: u8, top: u8, demand: u8) -> bool {
    if card == WHOT {
        return true;
    }
    if demand != NO_DEMAND {
        return shape(card) == demand;
    }
    shape(card) == shape(top) || number(card) == number(top)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_shoe_holds_every_card_once() {
        let shoe = build_shoe();
        let mut seen = [0u8; 256];
        for card in shoe {
            seen[card as usize] += 1;
        }
        for number in CIRCLE_NUMBERS {
            assert_eq!(seen[(CIRCLE * 16 + number) as usize], 1);
        }
        assert_eq!(seen[WHOT as usize], 5);
        assert_eq!(shoe.iter().filter(|c| **c != 0).count(), SHOE_LEN);
    }

    #[test]
    fn a_seed_always_deals_the_same_order() {
        let mut first = build_shoe();
        let mut second = build_shoe();
        let seed = [7u8; 32];
        shuffle(&mut first, &seed);
        shuffle(&mut second, &seed);
        assert_eq!(first, second);
        assert_ne!(first, build_shoe());
    }

    #[test]
    fn whot_sits_on_anything_and_a_demand_narrows_the_table() {
        assert!(matches(WHOT, 16 * 2 + 9, NO_DEMAND));
        assert!(matches(16 * 4 + 3, 16 * 4 + 11, NO_DEMAND));
        assert!(matches(16 * 1 + 11, 16 * 4 + 11, NO_DEMAND));
        assert!(!matches(16 * 1 + 2, 16 * 4 + 11, NO_DEMAND));
        assert!(matches(16 * 1 + 2, 16 * 4 + 11, TRIANGLE));
        assert!(!matches(WHOT, 16 * 4 + 11, TRIANGLE));
    }
}
