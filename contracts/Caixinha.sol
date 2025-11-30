// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

contract Caixinha {
    address public organizer;
    uint256 public goalWei;
    bool public closed;
    mapping(address => uint256) public contributions;
    uint256 public totalContributed;

    event Contributed(address indexed contributor, uint256 amount, uint256 newTotal);
    event Withdrawn(address indexed to, uint256 amount);
    event Closed();

    constructor(uint256 _goalWei) {
        organizer = msg.sender;
        goalWei   = _goalWei;
        closed    = false;
        totalContributed = 0;
    }

    modifier onlyOrganizer() { require(msg.sender == organizer, "not organizer"); _; }
    modifier notClosed()     { require(!closed, "closed"); _; }

    function contribute() external payable notClosed {
        require(msg.value > 0, "zero");
        contributions[msg.sender] += msg.value;
        totalContributed          += msg.value;
        emit Contributed(msg.sender, msg.value, totalContributed);
    }

    function withdraw() external onlyOrganizer notClosed {
        uint256 bal = address(this).balance;
        require(bal > 0, "no funds");
        (bool ok, ) = payable(organizer).call{value: bal}("");
        require(ok, "transfer failed");
        emit Withdrawn(organizer, bal);
    }

    function close() external onlyOrganizer {
        closed = true;
        emit Closed();
    }

    function getTotal() external view returns (uint256) {
        return totalContributed;
    }

    function getBalance() external view returns (uint256) {
        return address(this).balance;
    }

    function getMyContribution(address contributor) external view returns (uint256) {
        return contributions[contributor];
    }

    function isGoalReached() external view returns (bool) {
        return totalContributed >= goalWei;
    }
}
