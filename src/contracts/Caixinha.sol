
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

contract Caixinha {
    address public organizer;
    uint256 public goalWei;
    bool public closed;
    mapping(address => uint256) public contributions;
    uint256 public totalContributed;
    
    event Contributed(address indexed from, uint256 amount, uint256 newTotal);
    event Withdrawn(address indexed to, uint256 amount);
    event Closed();
    
    modifier onlyOrganizer() {
        require(msg.sender == organizer, "Apenas o organizador pode executar esta acao");
        _;
    }
    
    modifier notClosed() {
        require(!closed, "A caixinha esta fechada");
        _;
    }
    
    constructor(uint256 _goalWei) {
        organizer = msg.sender;
        goalWei = _goalWei;
        closed = false;
        totalContributed = 0;
    }
    
    function contribute() external payable notClosed {
        require(msg.value > 0, "Valor deve ser maior que zero");
        
        contributions[msg.sender] += msg.value;
        totalContributed += msg.value;
        
        emit Contributed(msg.sender, msg.value, totalContributed);
    }
    
    function withdraw() external onlyOrganizer notClosed {
        require(totalContributed >= goalWei, "Meta nao foi alcancada");
        
        uint256 amount = address(this).balance;
        require(amount > 0, "Nao ha fundos para sacar");
        
        closed = true;
        
        (bool success, ) = organizer.call{value: amount}("");
        require(success, "Falha ao transferir fundos");
        
        emit Withdrawn(organizer, amount);
        emit Closed();
    }
    
    function getTotal() external view returns (uint256) {
        return totalContributed;
    }
    
    function getBalance() external view returns (uint256) {
        return address(this).balance;
    }
    
    function isGoalReached() external view returns (bool) {
        return totalContributed >= goalWei;
    }
    
    function getContribution(address contributor) external view returns (uint256) {
        return contributions[contributor];
    }
    
    function emergencyClose() external onlyOrganizer notClosed {
        closed = true;
        emit Closed();
    }
    
    function emergencyRefund() external onlyOrganizer {
        require(closed, "Caixinha deve estar fechada para reembolso");
        
        uint256 refundAmount = contributions[msg.sender];
        require(refundAmount > 0, "Nao ha contribuicoes para reembolsar");
        
        contributions[msg.sender] = 0;
        
        (bool success, ) = msg.sender.call{value: refundAmount}("");
        require(success, "Falha ao reembolsar");
    }
}
