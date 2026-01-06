export type Conversation = {
  name: string;
  type: number; // 0 = người, 1 = nhóm
  color: string;
  lastTime?: number;
};