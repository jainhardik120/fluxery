import { registerOTel } from '@vercel/otel';

export const register = () => {
  registerOTel({ serviceName: 'flow-editor' });
};
