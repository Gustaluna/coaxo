import { AppFrame } from '@/frame/AppFrame';
import { RegisterWorker } from '@/offline/RegisterWorker';

export default function HomePage() {
  return (
    <>
      <AppFrame />
      <RegisterWorker />
    </>
  );
}
