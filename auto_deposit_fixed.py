#!/usr/bin/env python3
"""
Fixed Auto Deposit Script for GIWA ETH Bridging
This script automatically deposits ETH in batches using a modified approach.
"""

import os
import sys
import subprocess
import time
import tempfile
from decimal import Decimal, ROUND_DOWN

class FixedAutoDeposit:
    def __init__(self, target_amount: float, max_batch_size: float = 0.1):
        """
        Initialize the auto deposit bridge
        
        Args:
            target_amount: Total ETH amount to deposit (e.g., 10.0)
            max_batch_size: Maximum ETH per batch (e.g., 0.1)
        """
        self.target_amount = Decimal(str(target_amount))
        self.max_batch_size = Decimal(str(max_batch_size))
        
        # Calculate batches
        self.total_batches = int((self.target_amount / self.max_batch_size).quantize(Decimal('1'), rounding=ROUND_DOWN))
        self.remaining_amount = self.target_amount - (self.total_batches * self.max_batch_size)
        
        print(f"🎯 Target Amount: {self.target_amount} ETH")
        print(f"📦 Max Batch Size: {self.max_batch_size} ETH")
        print(f"🔄 Total Batches: {self.total_batches}")
        if self.remaining_amount > 0:
            print(f"➕ Final Batch: {self.remaining_amount} ETH")
        print("-" * 50)

    def create_deposit_script(self, amount: Decimal) -> str:
        """Create a temporary deposit script with the amount hardcoded"""
        script_content = f'''import {{publicClientL1, publicClientL2, account, walletClientL1}} from './config.js';
import {{formatEther, parseEther}} from "viem";
import {{getL2TransactionHashes}} from "viem/op-stack";

async function main() {{
  try {{
    // GIWA로 브릿징 하기 전, 여러분의 레이어 1 지갑에서 ETH 잔고를 확인해요.
    const l1Balance = await publicClientL1.getBalance({{ address: account.address }});
    console.log(`L1 Balance: ${{formatEther(l1Balance)}} ETH`);

    // 잔고가 충분한지 확인합니다.
    const depositAmount = parseEther("{amount}");
    if (l1Balance < depositAmount) {{
      console.error(`Error: Insufficient balance. You have ${{formatEther(l1Balance)}} ETH but trying to deposit ${{formatEther(depositAmount)}} ETH`);
      process.exit(1);
    }}

    console.log(`Depositing ${{formatEther(depositAmount)}} ETH to GIWA...`);

    // 레이어 1에서 deposit 트랜잭션을 전송하기 위해 파라미터를 build 합니다.
    const depositArgs = await publicClientL2.buildDepositTransaction({{
      mint: depositAmount,
      to: account.address,
    }});

    // 레이어 1에서 deposit 트랜잭션을 전송해요.
    // 이 과정에서 여러분의 ETH가 OptimismPortal 컨트랙트로 전송됩니다.
    const depositHash = await walletClientL1.depositTransaction(depositArgs);
    console.log(`Deposit transaction hash on L1: ${{depositHash}}`);

    // 위에서 전송한 레이어 1 트랜잭션이 완전히 처리될때까지 기다려요.
    const depositReceipt = await publicClientL1.waitForTransactionReceipt({{ hash: depositHash }});
    console.log('L1 transaction confirmed:', depositReceipt);

    // 레이어 1 트랜잭션의 결과인 receipt를 통해 레이어 2에서 발생할 deposit 트랜잭션의 hash를 미리 계산해요.
    const [l2Hash] = getL2TransactionHashes(depositReceipt);
    console.log(`Corresponding L2 transaction hash: ${{l2Hash}}`);

    // 위에서 계산한 레이어 2 deposit 트랜잭션이 처리될때까지 기다려요.
    // 이 과정은 대략 1~3분정도 소요됩니다.
    const l2Receipt = await publicClientL2.waitForTransactionReceipt({{
      hash: l2Hash,
    }});
    console.log('L2 transaction confirmed:', l2Receipt);
    console.log('Deposit completed successfully!');
  }} catch (error) {{
    console.error('Deposit failed:', error);
    process.exit(1);
  }}
}}

main();
'''
        return script_content

    def run_deposit_script(self, amount: Decimal) -> bool:
        """Run the deposit script with a specific amount"""
        try:
            print(f"🚀 Depositing {amount} ETH...")
            
            # Create temporary script file
            script_content = self.create_deposit_script(amount)
            
            with tempfile.NamedTemporaryFile(mode='w', suffix='.js', delete=False) as f:
                f.write(script_content)
                temp_script = f.name
            
            try:
                # Execute the deposit
                result = subprocess.run([
                    'node', '--import=tsx', temp_script
                ], capture_output=True, text=True, cwd='.', timeout=600)  # 10 minute timeout
                
                if result.returncode == 0:
                    print(f"✅ Successfully deposited {amount} ETH")
                    # Print relevant output lines
                    for line in result.stdout.split('\n'):
                        if any(keyword in line.lower() for keyword in ['balance', 'transaction', 'confirmed', 'completed']):
                            print(f"   {line}")
                    return True
                else:
                    print(f"❌ Deposit failed:")
                    print(f"   Error: {result.stderr}")
                    return False
                    
            finally:
                # Clean up temporary file
                if os.path.exists(temp_script):
                    os.remove(temp_script)
                    
        except subprocess.TimeoutExpired:
            print(f"⏰ Deposit timed out after 10 minutes")
            return False
        except Exception as e:
            print(f"❌ Error during deposit: {e}")
            return False

    def run_auto_deposit(self):
        """Run the auto deposit process"""
        print("🔄 Starting Auto Deposit Process...")
        
        # Check if private key is set
        if not os.getenv('TEST_PRIVATE_KEY'):
            print("❌ TEST_PRIVATE_KEY environment variable not set!")
            print("Please set it with: export TEST_PRIVATE_KEY=0x...")
            return False
        
        total_deposited = Decimal('0')
        successful_deposits = 0
        failed_deposits = 0
        
        # Process full batches
        for i in range(self.total_batches):
            batch_num = i + 1
            print(f"\n📦 Processing Batch {batch_num}/{self.total_batches} ({self.max_batch_size} ETH)")
            
            success = self.run_deposit_script(self.max_batch_size)
            if success:
                total_deposited += self.max_batch_size
                successful_deposits += 1
                print(f"✅ Batch {batch_num} completed. Total deposited: {total_deposited} ETH")
            else:
                failed_deposits += 1
                print(f"❌ Batch {batch_num} failed")
            
            # Wait between batches to avoid rate limiting
            if batch_num < self.total_batches:
                print("⏳ Waiting 30 seconds before next batch...")
                time.sleep(30)
        
        # Process remaining amount if any
        if self.remaining_amount > 0:
            print(f"\n📦 Processing Final Batch ({self.remaining_amount} ETH)")
            success = self.run_deposit_script(self.remaining_amount)
            if success:
                total_deposited += self.remaining_amount
                successful_deposits += 1
                print(f"✅ Final batch completed. Total deposited: {total_deposited} ETH")
            else:
                failed_deposits += 1
                print(f"❌ Final batch failed")
        
        # Summary
        print("\n" + "="*50)
        print("📊 AUTO DEPOSIT SUMMARY")
        print("="*50)
        print(f"🎯 Target Amount: {self.target_amount} ETH")
        print(f"✅ Successfully Deposited: {total_deposited} ETH")
        print(f"📦 Successful Batches: {successful_deposits}")
        print(f"❌ Failed Batches: {failed_deposits}")
        
        if total_deposited >= self.target_amount:
            print("🎉 Target amount reached successfully!")
        else:
            remaining = self.target_amount - total_deposited
            print(f"⚠️  Target not fully reached. Remaining: {remaining} ETH")
        
        return total_deposited >= self.target_amount

def main():
    """Main function"""
    print("🌉 GIWA Fixed Auto Deposit Bridge")
    print("="*50)
    
    # Get parameters from command line or user input
    if len(sys.argv) >= 3:
        target_amount = float(sys.argv[1])
        max_batch_size = float(sys.argv[2])
    else:
        try:
            target_amount = float(input("Enter target amount to deposit (ETH): "))
            max_batch_size = float(input("Enter max batch size (ETH, default 0.1): ") or "0.1")
        except ValueError:
            print("❌ Invalid input. Please enter valid numbers.")
            return
        except KeyboardInterrupt:
            print("\n⏹️  Operation cancelled by user.")
            return
    
    # Validate inputs
    if target_amount <= 0:
        print("❌ Target amount must be greater than 0")
        return
    
    if max_batch_size <= 0 or max_batch_size > target_amount:
        print("❌ Max batch size must be greater than 0 and less than or equal to target amount")
        return
    
    # Create and run auto deposit
    bridge = FixedAutoDeposit(
        target_amount=target_amount,
        max_batch_size=max_batch_size
    )
    
    try:
        success = bridge.run_auto_deposit()
        if success:
            print("\n🎉 Auto deposit completed successfully!")
        else:
            print("\n⚠️  Auto deposit completed with some failures.")
    except KeyboardInterrupt:
        print("\n⏹️  Auto deposit interrupted by user.")
    except Exception as e:
        print(f"\n❌ Auto deposit failed with error: {e}")

if __name__ == "__main__":
    main()

