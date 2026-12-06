import { manualBannerActions } from "./banner-actions";
import { measureWords } from "./boxes";
import { recordingTriggers } from "./card-triggers";
import { countingStore } from "./counting-store";
import { fakeArea, fakeChanges, faultyArea } from "./fake-area";
import { closedBreaker } from "./fake-breaker";
import {
  fakeDetector,
  heldDetector,
  pageDetector,
  partialDetector,
  rejectingDetector,
  turnDetector,
} from "./fake-detector";
import { fakeFileTransfer, fakeFileTransferHarness } from "./fake-file-transfer";
import { fakeFit } from "./fake-fit";
import { fakeFetch, fakeHttp, heldHttp, swappingRoute, timedHttp, withheldHttp } from "./fake-http";
import { fakePageProgress, fakeProgressSource, fakeTabPort } from "./fake-progress";
import { fakeSender, fakeStorePage, fakeTabIcon, fakeTabMessages } from "./fake-store-tab";
import { fakeTabs } from "./fake-tabs";
import { fixedClock } from "./fixed-clock";
import { fakeGm, fakeWatch, faultyGm } from "./gm-fake";
import { loggingStore, readHold } from "./logging-store";
import { manualQueue } from "./manual-queue";
import { memoryStore } from "./memory-store";
import { prototypeJs } from "./prototype-js";
import { consoleMocks, recordingLogger } from "./recording-logger";
import { recordingRenderer } from "./recording-renderer";
import { remoteSettings } from "./settings";
import { listener, spy } from "./spies";
import { noFaults } from "./storage-faults";
import { useTimerClock } from "./timer-clock";

/** The only source of test doubles: fakes of the ports and of the browser APIs under them. */
export const fake = {
  /** An `Http` answering from routes (see `make.item.route`), recording calls and overlap. */
  http: fakeHttp,
  /** A `fetch` answering from the same routes with real `Response` objects. */
  fetch: fakeFetch,
  /** An `Http` over routes whose requests answer one at a time, when the test says. */
  heldHttp,
  /** A fake `Http` that also records when each request went out by a `Clock`. */
  timedHttp,
  /** An `Http` that withholds every request. */
  withheldHttp,
  /** A route that answers as its first route until `swap()`, then as its second. */
  swappingRoute,
  /** A `storage.local` area that clones values in and out and records calls. */
  area: fakeArea,
  /** A `storage.local` area that injects `faults`. */
  faultyArea,
  /** A settings change event from another tab that a test fires by hand. */
  remoteSettings,
  /** A `storage.onChanged` for one storage area that a test fires by hand. */
  changes: fakeChanges,
  /** A load progress source that a test sends progress through. */
  progressSource: fakeProgressSource,
  /** A running page's progress that a test sends by hand, counting its rechecks. */
  pageProgress: fakePageProgress,
  /** One end of a progress port that a test drives as the other end. */
  tabPort: fakeTabPort,
  /** The tab calls, answering IDs such as `make.tabs()` and rejecting the calls in `fails`. */
  tabs: fakeTabs,
  /** A store page's window and document that a test shows, prerenders or restores by hand. */
  storePage: fakeStorePage,
  /** Runtime messages with their sender's tab ID, delivered by hand. */
  tabMessages: fakeTabMessages,
  /** A message sender that records its messages and rejects with `{ fails: true }`. */
  sender: fakeSender,
  /** The toolbar icon call, recording each tab and icon it sets; `{ fails: true }` rejects. */
  tabIcon: fakeTabIcon,
  /** A `GM_addValueChangeListener` that a test triggers by hand, per key. */
  watch: fakeWatch,
  /** The `GM` storage calls, storing serialized values. */
  gm: fakeGm,
  /** The `GM` storage calls, injecting `faults`. */
  faultyGm,
  /** Fault settings for `faultyArea` and `faultyGm`: none until a test sets them. */
  faults: noFaults,
  /** A `Detector` answering each ID with `verdictsFor(id)`, recording calls. */
  detector: fakeDetector,
  /** A `Detector` answering each call with the next of a list of answers, recording calls. */
  turnDetector,
  /** A `Detector` whose every call rejects. */
  rejectingDetector,
  /** A `Detector` that answers only the IDs a map holds and leaves the rest out. */
  partialDetector,
  /** A `Detector` whose call answers only once the test calls `release`. */
  heldDetector,
  /** A stand-in HTML fallback: one app page request per ID over an `Http`, all at once. */
  pageDetector,
  /** A `Breaker` that never opens. */
  closedBreaker,
  /** A `FileTransfer` in memory that lets a test act as the person. */
  fileTransfer: fakeFileTransfer,
  /** `fileTransfer` as the file transfer contract's harness. */
  fileTransferHarness: fakeFileTransferHarness,
  /** A `KeyValueStore` in memory, with optional initial values. */
  store: memoryStore,
  /** A `KeyValueStore` wrapper that counts calls and can break and heal. */
  countingStore,
  /** A `KeyValueStore` wrapper that logs calls and can act between two reads. */
  loggingStore,
  /** A `loggingStore` hook that holds the next read of one key until the test releases it. */
  readHold,
  /** A real logger over the English catalog, writing to mocks. */
  logger: recordingLogger,
  /** Console mocks for code that takes a console sink, such as `start`. */
  console: consoleMocks,
  /** A `CapsuleRenderer` that records batches, and draws badges with `{ badges: true }`. */
  renderer: recordingRenderer,
  /** `frame` and `delay` callbacks that a test runs by hand. */
  queue: manualQueue,
  /** Hover card triggers that record each element's binding and open nothing. */
  cardTriggers: recordingTriggers,
  /** Gives a text node's words a box, as a range over them measures it. */
  wordBox: measureWords,
  /** A fit check for chips that fold, whose room for kind chips a test sets. */
  fit: fakeFit,
  /** Banner actions whose promises a test settles by hand; a resolve shows the next view. */
  bannerActions: manualBannerActions,
  /** A callback that records its calls and runs `answer`, or returns nothing without one. */
  spy,
  /** A listener of one value that records each value it hears. */
  listener,
  /** A `Clock` that stands still at `t` until a test moves it. */
  clock: fixedClock,
  /** Fake timers and `Date` from `T0`, and a `Clock` on them; call `vi.useRealTimers()` after. */
  timerClock: useTimerClock,
  /** The built-ins Prototype.js patches on Steam's store pages; call the result to restore. */
  prototypeJs,
} as const;
