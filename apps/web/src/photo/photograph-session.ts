// "Foto" while listening: camera() of foto.js and fotografar() of app.js. The camera comes with E9;
// until then this entry point only warns, and the listening goes on.

import { NOT_MIGRATED_MESSAGE } from '@/frame/NotMigrated';
import { toast } from '@/listening/bridge';

export async function photographSession(): Promise<void> {
  toast(NOT_MIGRATED_MESSAGE);
}
