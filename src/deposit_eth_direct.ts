import {publicClientL1, publicClientL2, account, walletClientL1} from './config';
import {formatEther, parseEther} from "viem";
import {getL2TransactionHashes} from "viem/op-stack";

async function main() {
  // Get amount from command line argument
  const amountStr = process.argv[2];
  if (!amountStr) {
    console.error('Error: Amount required as command line argument');
    console.error('Usage: node --import=tsx src/deposit_eth_direct.ts <amount>');
    process.exit(1);
  }

  let depositAmount: bigint;
  try {
    const amount = parseFloat(amountStr);
    if (isNaN(amount) || amount <= 0) {
      throw new Error('Invalid amount');
    }
    depositAmount = parseEther(amountStr);
  } catch (error) {
    console.error('Error: Invalid amount. Please enter a valid number (e.g., 0.001)');
    process.exit(1);
  }

  try {
    // GIWA로 브릿징 하기 전, 여러분의 레이어 1 지갑에서 ETH 잔고를 확인해요.
    const l1Balance = await publicClientL1.getBalance({ address: account.address });
    console.log(`L1 Balance: ${formatEther(l1Balance)} ETH`);

    // 잔고가 충분한지 확인합니다.
    if (l1Balance < depositAmount) {
      console.error(`Error: Insufficient balance. You have ${formatEther(l1Balance)} ETH but trying to deposit ${formatEther(depositAmount)} ETH`);
      process.exit(1);
    }

    console.log(`Depositing ${formatEther(depositAmount)} ETH to GIWA...`);

    // 레이어 1에서 deposit 트랜잭션을 전송하기 위해 파라미터를 build 합니다.
    const depositArgs = await publicClientL2.buildDepositTransaction({
      mint: depositAmount,
      to: account.address,
    });

    // 레이어 1에서 deposit 트랜잭션을 전송해요.
    // 이 과정에서 여러분의 ETH가 OptimismPortal 컨트랙트로 전송됩니다.
    const depositHash = await walletClientL1.depositTransaction(depositArgs);
    
    if (!depositHash) {
      throw new Error('Failed to get transaction hash from deposit transaction');
    }
    
    console.log(`Deposit transaction hash on L1: ${depositHash}`);

    // 위에서 전송한 레이어 1 트랜잭션이 완전히 처리될때까지 기다려요.
    console.log('⏳ Waiting for L1 transaction confirmation...');
    const depositReceipt = await publicClientL1.waitForTransactionReceipt({ 
      hash: depositHash,
      timeout: 300000 // 5 minute timeout
    });
    
    if (!depositReceipt) {
      throw new Error('Failed to get transaction receipt');
    }
    
    console.log('L1 transaction confirmed:', depositReceipt);

    // 레이어 1 트랜잭션의 결과인 receipt를 통해 레이어 2에서 발생할 deposit 트랜잭션의 hash를 미리 계산해요.
    const [l2Hash] = getL2TransactionHashes(depositReceipt);
    console.log(`Corresponding L2 transaction hash: ${l2Hash}`);

    // 위에서 계산한 레이어 2 deposit 트랜잭션이 처리될때까지 기다려요.
    // 이 과정은 대략 1~3분정도 소요됩니다.
    console.log('⏳ Waiting for L2 transaction confirmation...');
    const l2Receipt = await publicClientL2.waitForTransactionReceipt({
      hash: l2Hash,
      timeout: 300000 // 5 minute timeout
    });
    console.log('L2 transaction confirmed:', l2Receipt);
    console.log('Deposit completed successfully!');
  } catch (error) {
    console.error('Deposit failed:', error);
    process.exit(1);
  }
}

main();
