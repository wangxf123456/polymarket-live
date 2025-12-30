import { ethers } from 'ethers';
import { Signature, SignedOrder } from './types';

export class PolymarketAuth {
  private wallet: ethers.Wallet;
  private chainId: number;

  constructor(privateKey: string, chainId: number) {
    this.wallet = new ethers.Wallet(privateKey);
    this.chainId = chainId;
  }

  public getAddress(): string {
    return this.wallet.address;
  }

  public async signOrder(order: any): Promise<SignedOrder> {
    const domain = {
      name: 'Polymarket CTF Exchange',
      version: '1',
      chainId: this.chainId,
      verifyingContract: '0x4bFb41d5B3570DeFd03C39a9A4D8dE6Bd8B8982E'
    };

    const types = {
      Order: [
        { name: 'salt', type: 'uint256' },
        { name: 'maker', type: 'address' },
        { name: 'signer', type: 'address' },
        { name: 'taker', type: 'address' },
        { name: 'tokenId', type: 'uint256' },
        { name: 'makerAmount', type: 'uint256' },
        { name: 'takerAmount', type: 'uint256' },
        { name: 'expiration', type: 'uint256' },
        { name: 'nonce', type: 'uint256' },
        { name: 'feeRateBps', type: 'uint256' },
        { name: 'side', type: 'uint8' },
        { name: 'signatureType', type: 'uint8' }
      ]
    };

    const signature = await this.wallet.signTypedData(domain, types, order);
    const sig = ethers.Signature.from(signature);

    return {
      ...order,
      signature: {
        r: sig.r,
        s: sig.s,
        v: sig.v
      }
    };
  }

  public async signMessage(message: string): Promise<string> {
    return await this.wallet.signMessage(message);
  }

  public async signApiKey(): Promise<{ signature: string; timestamp: number }> {
    const timestamp = Date.now();
    const message = `This message attests that I control the given wallet\n\nWallet address: ${this.wallet.address}\n\nTimestamp: ${timestamp}`;
    
    const signature = await this.signMessage(message);
    
    return { signature, timestamp };
  }
}