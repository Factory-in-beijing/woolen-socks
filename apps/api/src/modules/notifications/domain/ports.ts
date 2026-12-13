/** Port for text messages (principle 11). The real provider is not chosen yet; its adapter will live in infrastructure. */
export interface SmsSender {
  canDeliver(phone: string): boolean;
  send(phone: string, text: string): Promise<void>;
}
