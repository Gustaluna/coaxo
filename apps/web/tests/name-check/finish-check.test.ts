// The end of a check: judged, kept in memory and shown. Nothing of it goes to the device.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { finishCheck } from '@/name-check/finish-check';

const fake = vi.hoisted(() => ({
  describeRecording: vi.fn(),
  saveRecording: vi.fn(),
  loadAppSpecies: vi.fn(),
  judge: vi.fn(),
  keepLoose: vi.fn(),
  showRecord: vi.fn(),
}));
vi.mock('@/listening/save-recording', () => ({
  describeRecording: fake.describeRecording,
  saveRecording: fake.saveRecording,
}));
vi.mock('@/lib/app-species', () => ({ loadAppSpecies: fake.loadAppSpecies }));
vi.mock('@/name-check/judge', () => ({ judge: fake.judge }));
vi.mock('@/records/loose-records', () => ({ keepLoose: fake.keepLoose }));
vi.mock('@/listening/bridge', () => ({ showRecord: fake.showRecord }));

const SAID = { ids: [0], text: 'sapo' };
const VERDICT = { bate: 'sim' };
const WAV = new Blob(['wav']);
const ended = { decider: {}, photos: [] } as never;

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(Date, 'now').mockReturnValue(1234);
  fake.describeRecording.mockResolvedValue({
    record: { origem: 'arquivo', conferir: null, achados: [] },
    wav: WAV,
  });
  fake.loadAppSpecies.mockResolvedValue(['species']);
  fake.judge.mockReturnValue(VERDICT);
});

describe('finishCheck', () => {
  it('keeps the judged record in memory and shows it', async () => {
    await finishCheck(SAID)(ended);

    expect(fake.judge).toHaveBeenCalledWith(SAID, {}, ['species']);
    expect(fake.keepLoose).toHaveBeenCalledExactlyOnceWith({
      record: { origem: 'arquivo', conferir: VERDICT, achados: [], id: 'solta1234' },
      sound: WAV,
    });
    expect(fake.showRecord).toHaveBeenCalledExactlyOnceWith('solta1234');
    expect(fake.saveRecording).not.toHaveBeenCalled();
  });

  it('keeps and shows nothing when judging fails, and never stores', async () => {
    fake.judge.mockImplementation(() => {
      throw new Error('broken');
    });

    await expect(finishCheck(SAID)(ended)).rejects.toThrow('broken');

    expect(fake.keepLoose).not.toHaveBeenCalled();
    expect(fake.showRecord).not.toHaveBeenCalled();
    expect(fake.saveRecording).not.toHaveBeenCalled();
  });
});
