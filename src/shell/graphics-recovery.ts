import type { Input } from '@/engine/input/input';
import type { Loop } from '@/game/loop';
import { loadingFrame } from '@/game/loading';
import type { OpenWorld } from '@/modes/open-world';

/** Only an explicit reload from the interrupted page requests a reduced buffer. */
export function takeGraphicsFallback(): boolean {
  if (history.state?.limitBuffers !== true) return false;
  const state = { ...history.state };
  delete state.limitBuffers;
  history.replaceState(state, '');
  return true;
}

/** An interrupted view is not a pause spell on the server. Keep its updates running
 * and preserve any pause that belongs to an underlying menu or book. */
export function holdView(loop: Loop, input: Input, online: boolean) {
  const paused = loop.isPaused;
  const background = loop.isSimulationOnly;
  const lost = () => {
    input.blockView(true);
    if (!online) loop.setPaused(true);
    loop.setSimulationOnly(true);
  };
  lost();
  return {
    lost,
    draw: () => loop.setSimulationOnly(background),
    release() {
      if (!online) loop.setPaused(paused);
      input.blockView(false);
    },
  };
}

export function watchGraphics(canvas: HTMLCanvasElement, game: OpenWorld, persistent: boolean) {
  const { ctx, loop, net } = game;
  const { input, renderer } = ctx;
  let held: ReturnType<typeof holdView> | undefined;
  let generation = 0;
  let unsaved = false;
  const dialog = document.createElement('dialog');
  dialog.className = 'world-reset graphics-recovery';
  dialog.setAttribute('aria-labelledby', 'graphics-title');
  dialog.innerHTML = `
    <h2 id="graphics-title" tabindex="-1" autofocus></h2>
    <p role="status"></p><aside aria-live="polite"></aside>
    <footer><button value="reload">重新载入</button><button value="return">回到游戏</button></footer>`;
  const title = dialog.querySelector('h2')!;
  const status = dialog.querySelector('p')!;
  const saved = dialog.querySelector('aside')!;
  const reload = dialog.querySelector<HTMLButtonElement>('[value=reload]')!;
  const resume = dialog.querySelector<HTMLButtonElement>('[value=return]')!;
  const place = net ? '联机世界仍在继续。' : '单机世界已暂停。';
  dialog.oncancel = (e) => e.preventDefault();
  dialog.onkeydown = (e) => {
    e.stopPropagation();
    if (e.repeat && (e.code === 'Enter' || e.code === 'Space')) e.preventDefault();
  };

  const checkpoint = async () => {
    if (net) return { ok: true, text: '重新载入会断开本次连接，进度由服务器记录。' };
    if (!persistent) return { ok: false, text: '浏览器未开放本地存储，重新载入会丢失这次进度。' };
    const failed = { ok: false, text: '进度未能保存。建议等待画面恢复，重新载入可能损失进度。' };
    try {
      if (!(await game.save.checkpoint())) return failed;
      return {
        ok: true,
        text: ctx.dungeons?.active ? '世界进度已保存。重新载入会离开秘境。' : '世界进度已保存到本机。',
      };
    } catch {
      return failed;
    }
  };

  const lost = (event?: Event) => {
    event?.preventDefault();
    const current = ++generation;
    if (held) held.lost();
    else held = holdView(loop, input, !!net);
    title.textContent = '画面中断';
    status.textContent = place + '正在等待显卡恢复。也可以先关闭其他占用显存的窗口，再重新载入。';
    saved.textContent = '正在保存进度…';
    resume.hidden = true;
    reload.disabled = true;
    reload.value = 'reload';
    reload.textContent = '重新载入';
    if (!dialog.open) {
      document.body.append(dialog);
      dialog.showModal();
    }
    title.focus();
    void checkpoint().then((message) => {
      if (generation !== current) return;
      saved.textContent = message.text;
      unsaved = !message.ok;
      reload.disabled = false;
    });
  };
  const restored = async () => {
    if (!held) return;
    const current = generation;
    status.textContent = place + '显卡已连接，正在重绘。';
    held.draw();
    try {
      // The context event alone does not guarantee a usable GPU frame.
      await loadingFrame();
      await renderer.waitForFrame(loadingFrame);
      if (generation !== current) return;
      if (!loop.isRunning) throw new Error();
      title.textContent = '画面已恢复';
      status.textContent = place + '本次已降低绘制分辨率，原画质设置仍会保留。';
      resume.hidden = false;
      resume.focus();
    } catch {
      if (generation !== current) return;
      status.textContent = place + '无法完成重绘。请关闭其他占用显存的窗口后重新载入。';
    }
  };
  resume.onclick = () => {
    if (resume.hidden || !held) return;
    ++generation;
    held.release();
    held = undefined;
    dialog.close();
    dialog.remove();
    if (!input.suspended && !loop.isSimulationOnly) {
      canvas.focus();
      void input.requestLock();
    }
  };
  reload.onclick = () => {
    if (reload.disabled) return;
    if (reload.value !== 'lose' && unsaved) {
      reload.value = 'lose';
      reload.textContent = '确认放弃未存进度';
      return;
    }
    history.replaceState({ ...history.state, limitBuffers: true }, '');
    net?.leave();
    location.reload();
  };
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', restored);
  if (canvas.getContext('webgl2')?.isContextLost()) lost();
}
