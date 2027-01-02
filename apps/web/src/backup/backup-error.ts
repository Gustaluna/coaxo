// Why a file is refused as a whole. Never carries anything read from the file.

export type BackupReason = 'not-a-backup' | 'newer-version' | 'damaged' | 'different-exports';

export class BackupError extends Error {
  readonly reason: BackupReason;

  constructor(reason: BackupReason) {
    super(reason);
    this.name = 'BackupError';
    this.reason = reason;
  }
}
