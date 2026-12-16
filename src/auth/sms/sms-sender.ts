export const SMS_SENDER = Symbol('SMS_SENDER');


export interface SmsSender {
  send(toE164: string, message: string): Promise<void>;
}
