import Pointer from '@wexample/js-pointer/Common/Pointer';
import PointerControls from '@wexample/js-pointer/Common/PointerControls';
import Page from '@wexample/symfony-loader/js/Class/Page';
import { EVENT_AGENT_STOP } from '@wexample/symfony-loader/js/Services/AgentToolsService';
import { rippleAgentPress } from '@wexample/symfony-design-system/js/Helper/RippleHelper';

// What the scenarios hold the presence under, apart from any real agent.
const HOLD_TURN = 'demo:turn';
const HOLD_MANUAL = 'demo:manual';

// The pace of an agent's turn, between two of its steps.
const STEP_MS = 900;
const KEY_MS = 70;

// A bench for an agent at work: its presence held by hand, or a turn played
// on the targets — pointing, pressing, typing —, stopped by the presence's
// Stop as a real turn is; every gesture of its hand, one button each; a hand
// pressed with a button beside it, a dot following the mouse, and the
// settings all of them share, changed live.
export default class extends Page {
  private stopped: boolean = false;

  // What the page drew of its own, gone with it.
  private benchPointer: Pointer | null = null;

  private follower: Pointer | null = null;

  private controls: PointerControls | null = null;

  private readonly mouse = { x: 0, y: 0 };

  private readonly onPointerMove = (event: PointerEvent): void => {
    this.mouse.x = event.clientX;
    this.mouse.y = event.clientY;
  };

  public async exit(): Promise<void> {
    this.benchPointer?.destroy();
    this.follower?.destroy();
    this.controls?.destroy();
    window.removeEventListener('pointermove', this.onPointerMove);

    await super.exit();
  }

  async pageReady() {
    const agentTools = this.app.services.agentTools;
    const status = this.el.querySelector<HTMLElement>('[data-demo-agent-status]');
    const hold = this.el.querySelector<HTMLElement>('[data-demo-agent-hold]');
    const holdLabel = hold?.querySelector(':scope > span:last-child')?.textContent ?? '';

    if (!agentTools || !status || !hold) {
      return;
    }

    document.addEventListener(EVENT_AGENT_STOP, () => {
      this.stopped = true;
      status.textContent = status.dataset.stopped ?? '';
      this.setLabel(hold, holdLabel);
    });

    hold.addEventListener('click', () => {
      const holding = hold.getAttribute('aria-pressed') === 'true';

      if (holding) {
        agentTools.presence.release(HOLD_MANUAL);
        this.setLabel(hold, holdLabel);
      } else {
        agentTools.resume();
        agentTools.presence.hold(HOLD_MANUAL);
        this.setLabel(hold, hold.dataset.releaseLabel ?? holdLabel, true);
      }
    });

    this.el.querySelector('[data-demo-agent-turn]')?.addEventListener('click', () => void this.playTurn(status));
    this.el.querySelector('[data-demo-agent-wander]')?.addEventListener('click', () => void this.wander());

    this.el.querySelectorAll<HTMLElement>('[data-demo-agent-gesture]').forEach((button) => {
      button.addEventListener('click', () => void this.gesture(button.dataset.demoAgentGesture ?? '', button.dataset.label ?? null));
    });

    this.readyBench();
    this.readyFollower();

    const settings = this.el.querySelector<HTMLElement>('[data-demo-agent-settings]');

    if (settings) {
      this.controls = new PointerControls(agentTools.cursor.settings, settings);
    }
  }

  // An agent's act: the presence held while it lasts, none once the user
  // stopped the agent.
  private async act(run: () => Promise<void>): Promise<void> {
    const agentTools = this.app.services.agentTools!;
    const hold = `demo:gesture:${Math.random()}`;

    this.stopped = false;
    agentTools.resume();
    agentTools.presence.hold(hold);

    try {
      await run();
    } finally {
      agentTools.presence.release(hold);
    }
  }

  // One gesture of the hand, on the stage: a click — left, right, double —
  // on B, the piece dragged to the other slot, A encircled, the phrase
  // underlined, the paragraph framed, the draft scribbled out, the obsolete
  // passage crossed out, the piece's move to the other slot shown.
  private async gesture(kind: string, label: string | null): Promise<void> {
    const cursor = this.app.services.agentTools!.cursor;
    const a = this.el.querySelector<HTMLElement>('[data-demo-agent-a]')!;
    const b = this.el.querySelector<HTMLElement>('[data-demo-agent-b]')!;

    await this.act(async () => {
      switch (kind) {
        case 'click':
        case 'right':
        case 'double':
          await cursor.moveTo(b, { label });

          if (!this.stopped) {
            await cursor.click({ button: kind === 'right' ? 'right' : 'left', count: kind === 'double' ? 2 : 1 });
          }
          break;
        case 'drag':
          await this.dragPiece(label);
          break;
        case 'circle':
          await cursor.show('circle', a, { label });
          break;
        case 'underline':
          await cursor.show('underline', this.el.querySelector('[data-demo-agent-phrase]')!, { label });
          break;
        case 'frame':
          await cursor.show('frame', this.el.querySelector('[data-demo-agent-text]')!, { label });
          break;
        case 'scribble':
          await cursor.show('scribble', this.el.querySelector('[data-demo-agent-draft]')!, { label });
          break;
        case 'cross':
          await cursor.show('cross', this.el.querySelector('[data-demo-agent-obsolete]')!, { label });
          break;
        case 'move':
          await this.showMove(label);
          break;
      }
    });
  }

  // Where the piece would go, shown without moving it: the piece gone
  // round, an arrow to the slot it is not in, that slot gone round.
  private async showMove(label: string | null): Promise<void> {
    const piece = this.el.querySelector<HTMLElement>('[data-demo-agent-piece]')!;
    const to = [...this.el.querySelectorAll<HTMLElement>('[data-demo-agent-slot]')].find((slot) => !slot.contains(piece))!;

    await this.app.services.agentTools!.cursor.showMove(piece, to, { label });
  }

  // The piece carried to the slot it is not in: lifted out of the page's
  // flow while carried, following the hand, then put in its new slot.
  private async dragPiece(label: string | null): Promise<void> {
    const cursor = this.app.services.agentTools!.cursor;
    const piece = this.el.querySelector<HTMLElement>('[data-demo-agent-piece]')!;
    const slots = [...this.el.querySelectorAll<HTMLElement>('[data-demo-agent-slot]')];
    const to = slots.find((slot) => !slot.contains(piece))!;
    const lift = (at: { x: number; y: number }): void => {
      piece.classList.add('demo-agent--piece--carried');
      piece.style.translate = `${at.x - piece.offsetWidth / 2}px ${at.y - piece.offsetHeight / 2}px`;
    };

    await cursor.drag(piece, to, { label, carried: lift });

    piece.classList.remove('demo-agent--piece--carried');
    piece.style.translate = '';
    to.appendChild(piece);
  }

  // The bench: a hand that never moves, in the bench's margin before its
  // button, pressed while the button is — left or right —, released with it.
  private readyBench(): void {
    const button = this.el.querySelector<HTMLElement>('[data-demo-agent-bench]');

    if (!button) {
      return;
    }

    const pointer = this.benchPointer = new Pointer({ settings: this.app.services.agentTools!.cursor.settings, className: 'agent-cursor' });
    pointer.anchor(() => {
      const box = button.getBoundingClientRect();

      return { x: box.left - 28, y: box.top + box.height / 2 };
    });

    button.addEventListener('pointerdown', (event) => pointer.press(event.button === 2 ? 'right' : 'left'));
    button.addEventListener('contextmenu', (event) => event.preventDefault());

    for (const type of ['pointerup', 'pointerleave', 'pointercancel']) {
      button.addEventListener(type, () => pointer.release());
    }
  }

  // A dot following the mouse, shown while its box is ticked; pointing
  // unless told otherwise — a cursor does not float round where one aims.
  private readyFollower(): void {
    const toggle = this.el.querySelector<HTMLInputElement>('[data-demo-agent-follow]');
    const pointing = this.el.querySelector<HTMLInputElement>('[data-demo-agent-pointing]');

    if (!toggle || !pointing) {
      return;
    }

    this.mouse.x = window.innerWidth / 2;
    this.mouse.y = window.innerHeight / 2;
    window.addEventListener('pointermove', this.onPointerMove);

    toggle.addEventListener('change', () => {
      if (toggle.checked) {
        this.follower = new Pointer({ settings: this.app.services.agentTools!.cursor.settings, className: 'agent-cursor', pointing: pointing.checked });
        this.follower.follow(() => this.mouse);
      } else {
        this.follower?.destroy();
        this.follower = null;
      }
    });

    pointing.addEventListener('change', () => {
      if (this.follower) {
        this.follower.pointing = pointing.checked;
      }
    });
  }

  // Points at the first button, presses it, types in the field: each step
  // waits as an agent does, and none runs once the user stopped it.
  private async playTurn(status: HTMLElement): Promise<void> {
    const agentTools = this.app.services.agentTools!;
    const target = this.el.querySelector<HTMLElement>('[data-demo-agent-press-target]');
    const field = this.el.querySelector<HTMLInputElement>('[data-demo-agent-field]');
    const labels = this.el.querySelector<HTMLElement>('[data-demo-agent-turn]')?.dataset ?? {};

    this.stopped = false;
    agentTools.resume();
    agentTools.presence.hold(HOLD_TURN);
    status.textContent = status.dataset.playing ?? '';

    const steps: (() => Promise<void> | void)[] = [
      async () => {
        agentTools.pointer.point([target], { caller: 'demo' });
        await agentTools.cursor.moveTo(target, { label: labels.labelPoint });
      },
      () => {
        agentTools.cursor.say(labels.labelPress ?? null);
        return rippleAgentPress(this.app, target);
      },
      async () => {
        agentTools.pointer.point([field], { caller: 'demo' });
        await agentTools.cursor.moveTo(field, { label: labels.labelType });
      },
      async () => {
        if (!field) {
          return;
        }
        field.value = '';
        for (const letter of field.dataset.typed ?? '') {
          if (this.stopped) {
            return;
          }
          field.value += letter;
          await this.wait(KEY_MS);
        }
      },
      () => {
        agentTools.pointer.point([], { caller: 'demo' });
        agentTools.cursor.say(null);
      },
    ];

    for (const step of steps) {
      await this.wait(STEP_MS);
      if (this.stopped) {
        agentTools.pointer.point([], { caller: 'demo' });
        return;
      }
      await step();
    }

    agentTools.presence.release(HOLD_TURN);
    status.textContent = status.dataset.done ?? '';
  }

  // The hand going from one target to the next, near and far, small and
  // large: a bench to judge its curves, its pace and its trail by eye.
  private async wander(): Promise<void> {
    const agentTools = this.app.services.agentTools!;
    const targets = [...this.el.querySelectorAll<HTMLElement>('[data-demo-agent-wander-target]')];

    this.stopped = false;
    agentTools.resume();
    agentTools.presence.hold(HOLD_TURN);

    for (const target of [...targets, ...targets.slice().reverse()]) {
      if (this.stopped) {
        break;
      }
      await agentTools.cursor.moveTo(target);
      await this.wait(260);
    }

    agentTools.presence.release(HOLD_TURN);
  }

  private setLabel(button: HTMLElement, label: string, pressed: boolean = false): void {
    const text = button.querySelector(':scope > span:last-child');
    if (text) {
      text.textContent = label;
    }
    button.setAttribute('aria-pressed', pressed ? 'true' : 'false');
  }

  private wait(ms: number): Promise<void> {
    return new Promise((resolve) => window.setTimeout(resolve, ms));
  }
}
