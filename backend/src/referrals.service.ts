import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from './prisma.service.js';

type ReceiptResult = {
  state: 'received' | 'already_received';
  receiptId: string;
};

@Injectable()
export class ReferralsService {
  private readonly deliveryQueues = new Map<string, Promise<void>>();

  constructor(private readonly prisma: PrismaService) {}

  async createReferral() {
    const number = await this.prisma.referral.count();
    const patientReference = `PAT-${String(number + 1).padStart(3, '0')}`;
    const referral = await this.prisma.referral.create({
      data: { patientReference },
    });

    return this.getReferral(referral.id);
  }

  async listReferrals() {
    const referrals = await this.prisma.referral.findMany({
      include: {
        _count: {
          select: { attempts: true, partnerReceipts: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return referrals.map((referral) => ({
      id: referral.id,
      patientReference: referral.patientReference,
      partnerId: referral.partnerId,
      status: referral.status,
      attemptCount: referral._count.attempts,
      partnerReceiptCount: referral._count.partnerReceipts,
      createdAt: referral.createdAt,
    }));
  }

  async getReferral(id: string) {
    const referral = await this.prisma.referral.findUnique({
      where: { id },
      include: {
        attempts: { orderBy: { attemptNumber: 'asc' } },
        partnerReceipts: true,
      },
    });

    if (!referral) {
      throw new NotFoundException('Referral not found');
    }

    return {
      id: referral.id,
      patientReference: referral.patientReference,
      partnerId: referral.partnerId,
      status: referral.status,
      createdAt: referral.createdAt,
      attempts: referral.attempts.map((attempt) => ({
        id: attempt.id,
        attemptNumber: attempt.attemptNumber,
        status: attempt.status,
        idempotencyKey: attempt.idempotencyKey,
        partnerResponse: attempt.partnerResponse,
        errorMessage: attempt.errorMessage,
        createdAt: attempt.createdAt,
        completedAt: attempt.completedAt,
      })),
      partnerReceiptCount: referral.partnerReceipts.length,
    };
  }

  async deliver(id: string, simulateLostResponse: boolean) {
    const previous = this.deliveryQueues.get(id) ?? Promise.resolve();
    let release!: () => void;
    const current = new Promise<void>((resolve) => {
      release = resolve;
    });
    this.deliveryQueues.set(id, current);

    await previous;
    try {
      return await this.deliverLocked(id, simulateLostResponse);
    } finally {
      release();
      if (this.deliveryQueues.get(id) === current) {
        this.deliveryQueues.delete(id);
      }
    }
  }

  private async deliverLocked(id: string, simulateLostResponse: boolean) {
    const referral = await this.prisma.referral.findUnique({ where: { id } });
    if (!referral) {
      throw new NotFoundException('Referral not found');
    }

    await this.prisma.referral.update({
      where: { id },
      data: { status: 'PENDING' },
    });

    const attemptNumber =
      (await this.prisma.deliveryAttempt.count({ where: { referralId: id } })) +
      1;
    const idempotencyKey = `referral-${referral.id}`;

    const attempt = await this.prisma.deliveryAttempt.create({
      data: {
        referralId: id,
        attemptNumber,
        idempotencyKey,
        status: 'PENDING',
      },
    });

    let receipt: ReceiptResult;
    try {
      receipt = await this.mockPartnerReceive(
        referral.partnerId,
        referral.id,
        idempotencyKey,
      );
    } catch {
      await this.prisma.deliveryAttempt.update({
        where: { id: attempt.id },
        data: {
          status: 'FAILED',
          errorMessage: 'Partner receipt could not be persisted',
          completedAt: new Date(),
        },
      });
      await this.prisma.referral.update({
        where: { id },
        data: { status: 'FAILED' },
      });
      return this.getReferral(id);
    }

    if (simulateLostResponse) {
      await this.prisma.deliveryAttempt.update({
        where: { id: attempt.id },
        data: {
          status: 'TIMED_OUT',
          partnerResponse: receipt.state,
          errorMessage: 'Simulated response lost after partner committed receipt',
          completedAt: new Date(),
        },
      });
      await this.prisma.referral.update({
        where: { id },
        data: { status: 'TIMED_OUT' },
      });
    } else {
      await this.prisma.deliveryAttempt.update({
        where: { id: attempt.id },
        data: {
          status: 'CONFIRMED',
          partnerResponse: receipt.state,
          completedAt: new Date(),
        },
      });
      await this.prisma.referral.update({
        where: { id },
        data: { status: 'CONFIRMED' },
      });
    }

    return this.getReferral(id);
  }

  async getPartnerReceipts() {
    return this.prisma.partnerReceipt.findMany({
      orderBy: { receivedAt: 'asc' },
    });
  }

  private async mockPartnerReceive(
    partnerId: string,
    referralId: string,
    idempotencyKey: string,
  ): Promise<ReceiptResult> {
    const existing = await this.prisma.partnerReceipt.findFirst({
      where: {
        partnerId,
        OR: [{ idempotencyKey }, { referralId }],
      },
    });

    if (existing) {
      return { state: 'already_received', receiptId: existing.id };
    }

    try {
      const receipt = await this.prisma.partnerReceipt.create({
        data: { partnerId, referralId, idempotencyKey },
      });
      return { state: 'received', receiptId: receipt.id };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const receipt = await this.prisma.partnerReceipt.findFirstOrThrow({
          where: {
            partnerId,
            OR: [{ idempotencyKey }, { referralId }],
          },
        });
        return { state: 'already_received', receiptId: receipt.id };
      }
      throw error;
    }
  }
}
