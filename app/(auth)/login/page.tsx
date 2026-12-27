import { LoginForm } from './LoginForm';
import { logAcceso } from './actions';

export default async function LoginPage() {
  await logAcceso(null, null, '/login');
  return <LoginForm />;
}
