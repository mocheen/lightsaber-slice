// 消息常量与类型定义

export const TOGGLE_LIGHTSABER_MESSAGE = 'lightsaber-slice:toggle';
export const TOGGLE_IDLE_MESSAGE = 'lightsaber-slice:toggle-idle';
export const GET_LIGHTSABER_STATE_MESSAGE = 'lightsaber-slice:get-state';

export type ToggleMessage = {
  type: typeof TOGGLE_LIGHTSABER_MESSAGE;
};

export type ToggleIdleMessage = {
  type: typeof TOGGLE_IDLE_MESSAGE;
};

export type GetStateMessage = {
  type: typeof GET_LIGHTSABER_STATE_MESSAGE;
};

export type StateResponse = {
  ok: true;
  active: boolean;
  idle: boolean;
};
