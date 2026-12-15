pragma solidity 0.8.28;

import {FHE, euint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {ERC7984} from "@openzeppelin/confidential-contracts/token/ERC7984/ERC7984.sol";

/// @notice Test chips for the Whot table. Balances are euint64 handles; only the
///         holder can decrypt their own balance.
contract WhotChip is ERC7984, ZamaEthereumConfig {
    uint64 public constant DRIP = 1_000 * 10 ** 6;
    mapping(address => uint48) public takenAt;

    error AlreadyTaken();

    constructor()
        ERC7984("Whot Chips", "cWHOT", "https://github.com/eminentcodes/zama-whot")
    {}

    /// @notice One drip per wallet per UTC day. The amount is encrypted before it
    ///         ever touches the balance, so the mint itself leaks nothing.
    function faucet() external {
        uint48 last = takenAt[msg.sender];
        if (last != 0 && block.timestamp < uint256(last) + 1 days) revert AlreadyTaken();
        takenAt[msg.sender] = uint48(block.timestamp);
        _mint(msg.sender, FHE.asEuint64(DRIP));
    }

    /// @notice The table needs an operator window long enough to cover a match.
    function allowTable(address table) external {
        setOperator(table, uint48(block.timestamp + 30 days));
    }
}
