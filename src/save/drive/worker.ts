import { create, encrypt, ready, unlock } from './cipher';
import type { Reply, Request } from './format';

let slot: ReturnType<typeof unlock>['slot'] | null = null;

/** One lifetime, one generation. A cancelled setup cannot replace the key of a playing session. */
function perform(request: Request): Reply['result'] {
  if (request.op === 'write') {
    if (!slot) throw new Error('locked');
    return encrypt(slot, request.input.progress, request.input.parent);
  }
  if (slot) throw new Error('already open');
  if (request.op === 'open') {
    const data = unlock(request.input.bytes, request.input.proof);
    slot = data.slot;
    return { progress: data.progress, head: data.head };
  }
  const data = create(request.input.password, request.input.source);
  slot = data.slot;
  return { snapshot: data.snapshot, progress: data.progress, recovery: data.recovery };
}

// Never forward an exception or credential to the page's error reporting path.
const loaded = ready.then(() => true, () => false);
self.onmessage = async (e: MessageEvent<Request>): Promise<void> => {
  const request = e.data;
  const response: Reply = { id: request.id };
  if (await loaded) {
    try { response.result = perform(request); } catch { /* one generic failure, including bad authentication */ }
  }
  self.postMessage(response);
};
