// 消息常量与类型定义

export const TOGGLE_LIGHTSABER_MESSAGE = 'lightsaber-slice:toggle';
export const TOGGLE_IDLE_MESSAGE = 'lightsaber-slice:toggle-idle';
export const GET_LIGHTSABER_STATE_MESSAGE = 'lightsaber-slice:get-state';
export const PREVIEW_SWIPE_MESSAGE = 'lightsaber-slice:preview-swipe';
export const APPLY_EQUIPPED_MESSAGE = 'lightsaber-slice:apply-equipped';

export type ToggleMessage = {
  type: typeof TOGGLE_LIGHTSABER_MESSAGE;
};

export type ToggleIdleMessage = {
  type: typeof TOGGLE_IDLE_MESSAGE;
};

export type GetStateMessage = {
  type: typeof GET_LIGHTSABER_STATE_MESSAGE;
};

export type PreviewSwipeMessage = {
  type: typeof PREVIEW_SWIPE_MESSAGE;
  config: Record<string, string>; // 品类 → itemId
};

export type ApplyEquippedMessage = {
  type: typeof APPLY_EQUIPPED_MESSAGE;
  config: Record<string, string>;
};

export type StateResponse = {
  ok: true;
  active: boolean;
  idle: boolean;
};
