import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { PrismaService } from './../src/prisma.service.js';

describe('Pathway Relay (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    prisma = app.get(PrismaService);
    await app.init();
  });

  beforeEach(async () => {
    await prisma.partnerReceipt.deleteMany();
    await prisma.deliveryAttempt.deleteMany();
    await prisma.referral.deleteMany();
  });

  it('creates one receipt across a lost response and retry', async () => {
    const createResponse = await request(app.getHttpServer())
      .post('/referrals')
      .expect(201);
    const referralId = createResponse.body.id as string;

    await request(app.getHttpServer())
      .post(`/referrals/${referralId}/deliver`)
      .send({ simulateLostResponse: true })
      .expect(201);

    const timedOut = await request(app.getHttpServer())
      .get(`/referrals/${referralId}`)
      .expect(200);

    expect(timedOut.body.status).toBe('TIMED_OUT');
    expect(timedOut.body.attempts).toHaveLength(1);
    expect(timedOut.body.attempts[0].status).toBe('TIMED_OUT');

    await request(app.getHttpServer())
      .post(`/referrals/${referralId}/deliver`)
      .send({ simulateLostResponse: false })
      .expect(201);

    const confirmed = await request(app.getHttpServer())
      .get(`/referrals/${referralId}`)
      .expect(200);
    const receipts = await request(app.getHttpServer())
      .get('/partners/demo/receipts')
      .expect(200);

    expect(confirmed.body.attempts).toHaveLength(2);
    expect(confirmed.body.attempts.map((attempt: { status: string }) => attempt.status))
      .toEqual(['TIMED_OUT', 'CONFIRMED']);
    expect(confirmed.body.partnerReceiptCount).toBe(1);
    expect(receipts.body).toHaveLength(1);
    expect(confirmed.body.attempts[0].partnerResponse).toBe('received');
    expect(confirmed.body.attempts[1].partnerResponse).toBe('already_received');
  });

  it('does not create duplicate receipts for concurrent deliveries', async () => {
    const createResponse = await request(app.getHttpServer())
      .post('/referrals')
      .expect(201);
    const referralId = createResponse.body.id as string;

    await Promise.all([
      request(app.getHttpServer())
        .post(`/referrals/${referralId}/deliver`)
        .send({ simulateLostResponse: false })
        .expect(201),
      request(app.getHttpServer())
        .post(`/referrals/${referralId}/deliver`)
        .send({ simulateLostResponse: false })
        .expect(201),
    ]);

    const referral = await request(app.getHttpServer())
      .get(`/referrals/${referralId}`)
      .expect(200);
    const receipts = await request(app.getHttpServer())
      .get('/partners/demo/receipts')
      .expect(200);

    expect(referral.body.attempts).toHaveLength(2);
    expect(receipts.body).toHaveLength(1);
    expect(referral.body.partnerReceiptCount).toBe(1);
  });

  afterAll(async () => {
    await app.close();
  });
});
