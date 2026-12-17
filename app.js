(() => {
  class JobNode {
    constructor(item, link = null) { this.item = item; this.link = link; }
  }

  class LinkedQueue {
    constructor() { this.front = null; this.rear = null; this.size = 0; }
    empty() { return this.front === null; }
    enqueue(item) {
      const node = new JobNode(item);
      if (this.empty()) this.front = this.rear = node;
      else { this.rear.link = node; this.rear = node; }
      this.size++;
    }
    dequeue() {
      if (this.empty()) return null;
      const node = this.front;
      this.front = node.link;
      if (this.front === null) this.rear = null;
      node.link = null;
      this.size--;
      return node.item;
    }
    toArray() {
      const result = [];
      for (let node = this.front; node !== null; node = node.link) result.push(node.item);
      return result;
    }
  }

  class LinkedStack {
    constructor() { this.top = null; this.size = 0; }
    empty() { return this.top === null; }
    push(item) { this.top = new JobNode(item, this.top); this.size++; }
    peek() { return this.empty() ? null : this.top.item; }
    pop() {
      if (this.empty()) return null;
      const node = this.top;
      this.top = node.link;
      node.link = null;
      this.size--;
      return node.item;
    }
    toArray() {
      const result = [];
      for (let node = this.top; node !== null; node = node.link) result.push(node.item);
      return result;
    }
  }

  const form = document.querySelector('#job-form');
  const documentInput = document.querySelector('#document-name');
  const pagesInput = document.querySelector('#page-count');
  const suffixInput = document.querySelector('#student-id');
  const actionFeedback = document.querySelector('#action-feedback');
  const queueView = document.querySelector('#queue-view');
  const stackView = document.querySelector('#stack-view');
  const stepCounter = document.querySelector('#step-counter');
  const stepOperation = document.querySelector('#step-operation');
  const stepReason = document.querySelector('#step-reason');
  const jobFocus = document.querySelector('#highlight-job');
  const historyRange = document.querySelector('#history-range');
  const historySteps = document.querySelector('#history-steps');
  const previousButton = document.querySelector('#previous-step');
  const nextButton = document.querySelector('#next-step');
  const playButton = document.querySelector('#play-steps');
  const flowStage = document.querySelector('#flow-stage');
  const mainCode = document.querySelector('#main-code');
  const mainCopyStatus = document.querySelector('#main-copy-status');

  let queue = new LinkedQueue();
  let stack = new LinkedStack();
  let nextNumber = 1;
  let history = [];
  let activeIndex = 0;
  let playbackTimer = null;

  const cloneJobs = jobs => jobs.map(job => ({ ...job }));

  function snapshot(operation, reason, focus = null, status = 'success', message = '') {
    return {
      operation, reason, focus, status, message,
      queue: cloneJobs(queue.toArray()),
      stack: cloneJobs(stack.toArray()),
      nextNumber
    };
  }

  function makeInitialHistory() {
    pausePlayback();
    queue = new LinkedQueue();
    stack = new LinkedStack();
    nextNumber = 1;
    history = [snapshot('حالة البداية', 'ابدأ بطابور ومكدس فارغين. كل عقدة تحمل بيانات مهمة ورابطًا إلى العقدة التالية.', null, 'neutral', 'ابدأ بإضافة طلب أو اختر حالة اختبار جاهزة.')];
    activeIndex = 0;
    render();
  }

  function restoreState(saved) {
    queue = new LinkedQueue();
    saved.queue.forEach(job => queue.enqueue({ ...job }));
    stack = new LinkedStack();
    saved.stack.slice().reverse().forEach(job => stack.push({ ...job }));
    nextNumber = saved.nextNumber;
  }

  function addStep(operation, reason, focus = null, status = 'success', message = '') {
    pausePlayback();
    if (activeIndex < history.length - 1) history = history.slice(0, activeIndex + 1);
    history.push(snapshot(operation, reason, focus, status, message));
    activeIndex = history.length - 1;
    render();
  }

  function makeJob(documentName, pages, suffix) {
    const job = {
      id: `${suffix}-${String(nextNumber).padStart(2, '0')}`,
      document: documentName,
      pages: Number(pages)
    };
    nextNumber++;
    return job;
  }

  function enqueueJob(documentName, pages, suffix, sample = false) {
    restoreState(history[activeIndex]);
    const job = makeJob(documentName, pages, suffix);
    const wasEmpty = queue.empty();
    queue.enqueue(job);
    const reason = wasEmpty
      ? `أنشأنا عقدة ${job.id}. بما أن Queue كانت فارغة، أصبح Front وRear يشيران إلى العقدة نفسها.`
      : `ربطنا العقدة الجديدة ${job.id} بعد عقدة Rear الحالية، ثم حدّثنا Rear ليشير إليها.`;
    const message = `أُضيف ${job.id} (${job.document}) إلى مؤخرة Queue.`;
    addStep('إضافة طلب · enqueue', reason, job.id, 'success', message);
    if (!sample) actionFeedback.className = 'action-feedback success';
  }

  function processNext() {
    restoreState(history[activeIndex]);
    if (queue.empty()) {
      addStep('محاولة طباعة · Queue فارغة', 'فحصنا empty() أولًا. لا يوجد Front يمكن إزالته، لذلك بقيت المؤشرات كما هي ولم يحدث انهيار.', null, 'error', 'لا توجد مهمة انتظار للطباعة.');
      return;
    }
    const job = queue.dequeue();
    stack.push(job);
    const emptyAfter = queue.empty();
    const resetNote = emptyAfter ? ' أصبحت Queue فارغة، لذلك أعدنا Rear إلى null أيضًا.' : '';
    addStep(`طباعة ${job.id} · dequeue ثم push`, `أزلنا أقدم طلب من Front (FIFO)، ثم دفعنا المهمة نفسها إلى Top في Stack. عند dequeue أصبحت Front هي العقدة التالية.${resetNote}`, job.id, 'success', `اكتملت طباعة ${job.id}؛ انتقلت المهمة إلى Stack.`);
  }

  function peekLatest() {
    restoreState(history[activeIndex]);
    const job = stack.peek();
    if (!job) {
      addStep('محاولة peek · Stack فارغ', 'فحصنا empty() قبل القراءة. لا توجد عقدة عند Top، فأعدنا حالة فارغة دون إزالة أي شيء.', null, 'error', 'لا توجد مهمة مكتملة لعرضها.');
      return;
    }
    addStep(`peek على ${job.id}`, `قرأنا item عند Top وهي ${job.id}. لم نغيّر Top أو أي link، لذلك تبقى المهمة في Stack.`, job.id, 'success', `آخر مهمة مكتملة هي ${job.id} (${job.document}).`);
  }

  function popLatest() {
    restoreState(history[activeIndex]);
    const job = stack.pop();
    if (!job) {
      addStep('محاولة pop · Stack فارغ', 'فحصنا empty() قبل الإزالة. لا توجد عقدة عند Top، لذلك بقي Stack فارغًا دون خطأ وقت التشغيل.', null, 'error', 'لا توجد مهمة مكتملة لاسترجاعها.');
      return;
    }
    addStep(`pop وإزالة ${job.id}`, `حفظنا المهمة عند Top، ثم حرّكنا Top إلى العقدة التالية. أزيلت ${job.id} من سجل المهام المكتملة.`, job.id, 'success', `استرجعنا ${job.id} من Stack.`);
  }

  function element(tag, className, text = '') {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function renderJobCard(job, highlight, mode, position, total) {
    const card = element('div', `job-node${job.id === highlight ? ' highlight' : ''}${mode === 'stack' && position === 0 ? ' is-top' : ''}`);
    const id = element('span', 'job-node-id', job.id);
    const name = element('span', 'job-node-doc', job.document);
    const pages = element('span', 'job-node-pages', `${job.pages} أوراق`);
    card.append(id, name, pages);
    if (mode === 'queue') {
      if (position === 0) card.append(element('span', 'node-pointer front', 'FRONT'));
      if (position === total - 1) card.append(element('span', 'node-pointer rear', 'REAR'));
    }
    return card;
  }

  function renderQueue(saved) {
    document.querySelector('#queue-count').textContent = String(saved.queue.length);
    document.querySelector('#front-pointer').textContent = saved.queue.length ? `FRONT = ${saved.queue[0].id}` : 'FRONT = null';
    document.querySelector('#rear-pointer').textContent = saved.queue.length ? `REAR = ${saved.queue[saved.queue.length - 1].id}` : 'REAR = null';
    queueView.replaceChildren();
    if (!saved.queue.length) {
      queueView.append(element('p', 'structure-empty', 'لا توجد طلبات انتظار'));
      return;
    }
    saved.queue.forEach((job, index) => {
      const wrap = element('div', 'queue-node-wrap');
      wrap.append(renderJobCard(job, saved.focus, 'queue', index, saved.queue.length));
      if (index < saved.queue.length - 1) wrap.append(element('span', 'node-arrow', '→'));
      queueView.append(wrap);
    });
  }

  function renderStack(saved) {
    document.querySelector('#stack-count').textContent = String(saved.stack.length);
    document.querySelector('#top-pointer').textContent = saved.stack.length ? `TOP = ${saved.stack[0].id}` : 'TOP = null';
    stackView.replaceChildren();
    if (!saved.stack.length) {
      stackView.append(element('p', 'structure-empty', 'لا توجد مهام مكتملة'));
      return;
    }
    saved.stack.forEach((job, index) => stackView.append(renderJobCard(job, saved.focus, 'stack', index, saved.stack.length)));
  }

  function render() {
    if (!history.length) return;
    const saved = history[activeIndex];
    flowStage.dataset.phase = getFlowPhase(saved.operation);
    stepCounter.textContent = `الخطوة ${activeIndex + 1} من ${history.length}`;
    stepOperation.textContent = saved.operation;
    stepReason.textContent = saved.reason;
    jobFocus.textContent = saved.focus || '—';
    renderQueue(saved);
    renderStack(saved);
    actionFeedback.textContent = saved.message || 'تصفّح حالات Queue وStack خطوة بخطوة.';
    actionFeedback.className = `action-feedback ${saved.status === 'error' ? 'error' : saved.status === 'success' ? 'success' : ''}`;
    historyRange.max = String(history.length - 1);
    historyRange.value = String(activeIndex);
    previousButton.disabled = activeIndex === 0;
    nextButton.disabled = activeIndex === history.length - 1;
    playButton.disabled = history.length < 2;
    historySteps.replaceChildren();
    history.forEach((item, index) => {
      const button = element('button', `history-step${index === activeIndex ? ' active' : ''}`, String(index + 1));
      button.type = 'button';
      button.title = item.operation;
      button.setAttribute('aria-label', `الخطوة ${index + 1}: ${item.operation}`);
      if (index === activeIndex) button.setAttribute('aria-current', 'step');
      button.addEventListener('click', () => goTo(index));
      historySteps.append(button);
    });
    const activeButton = historySteps.children[activeIndex];
    if (activeButton) activeButton.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function getFlowPhase(operation) {
    if (operation.includes('enqueue') || operation.includes('إضافة طلب')) return 'enqueue';
    if (operation.startsWith('طباعة ')) return 'print';
    if (operation.includes('peek') || operation.includes('pop')) return 'stack';
    return 'idle';
  }

  function pausePlayback() {
    if (playbackTimer !== null) window.clearInterval(playbackTimer);
    playbackTimer = null;
    if (playButton) {
      playButton.setAttribute('aria-pressed', 'false');
      playButton.innerHTML = 'شغّل الخطوات <span aria-hidden="true">▶</span>';
    }
  }

  function togglePlayback() {
    if (playbackTimer !== null) {
      pausePlayback();
      return;
    }
    if (history.length < 2) return;
    if (activeIndex === history.length - 1) goTo(0, true);
    playButton.setAttribute('aria-pressed', 'true');
    playButton.innerHTML = 'أوقف العرض <span aria-hidden="true">Ⅱ</span>';
    playbackTimer = window.setInterval(() => {
      if (activeIndex >= history.length - 1) {
        pausePlayback();
        return;
      }
      goTo(activeIndex + 1, true);
      if (activeIndex >= history.length - 1) pausePlayback();
    }, 1150);
  }

  function goTo(index, fromPlayback = false) {
    if (!fromPlayback) pausePlayback();
    activeIndex = Math.max(0, Math.min(index, history.length - 1));
    render();
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    const documentName = documentInput.value.trim();
    const pages = Number(pagesInput.value);
    const suffix = suffixInput.value.trim();
    if (!documentName) { actionFeedback.textContent = 'اكتب اسم الملف قبل الإضافة.'; actionFeedback.className = 'action-feedback error'; return; }
    if (!Number.isInteger(pages) || pages < 1 || pages > 999) { actionFeedback.textContent = 'عدد الأوراق يجب أن يكون عددًا صحيحًا بين 1 و999.'; actionFeedback.className = 'action-feedback error'; return; }
    if (!/^\d{4}$/.test(suffix)) { actionFeedback.textContent = 'أدخل آخر أربعة أرقام من الرقم الجامعي.'; actionFeedback.className = 'action-feedback error'; suffixInput.focus(); return; }
    enqueueJob(documentName, pages, suffix);
  });

  document.querySelectorAll('[data-action]').forEach(button => button.addEventListener('click', () => {
    const action = button.dataset.action;
    if (action === 'process') processNext();
    if (action === 'peek') peekLatest();
    if (action === 'pop') popLatest();
  }));

  function sampleJob(documentName, pages, suffix = '1234') {
    restoreState(history[activeIndex]);
    const job = makeJob(documentName, pages, suffix);
    const wasEmpty = queue.empty();
    queue.enqueue(job);
    addStep(`إضافة طلب · ${job.id}`, wasEmpty
      ? `أنشأنا عقدة ${job.id}. الطابور فارغ، لذلك Front وRear يشيران إلى العقدة نفسها.`
      : `أضفنا ${job.id} بعد Rear ثم حرّكنا Rear إلى العقدة الجديدة.`, job.id, 'success', `أُضيف الطلب التجريبي ${job.id}.`);
  }

  function runScenario(name) {
    makeInitialHistory();
    if (name === 'empty') {
      processNext();
      peekLatest();
      popLatest();
      return;
    }
    if (name === 'single') {
      sampleJob('Report.pdf', 3);
      processNext();
      peekLatest();
      return;
    }
    if (name === 'multiple') {
      sampleJob('Report.pdf', 3);
      sampleJob('Slides.pptx', 8);
      sampleJob('Notes.docx', 2);
      processNext();
      processNext();
      processNext();
      peekLatest();
      popLatest();
      return;
    }
    if (name === 'reuse') {
      sampleJob('Report.pdf', 3);
      processNext();
      sampleJob('Minutes.pdf', 2);
      processNext();
    }
  }

  document.querySelectorAll('[data-scenario]').forEach(button => button.addEventListener('click', () => runScenario(button.dataset.scenario)));
  document.querySelector('#reset-button').addEventListener('click', makeInitialHistory);
  playButton.addEventListener('click', togglePlayback);
  previousButton.addEventListener('click', () => goTo(activeIndex - 1));
  nextButton.addEventListener('click', () => goTo(activeIndex + 1));
  historyRange.addEventListener('input', () => goTo(Number(historyRange.value)));

  document.querySelector('#copy-main').addEventListener('click', async () => {
    const codeText = mainCode.textContent.trim();
    try {
      await navigator.clipboard.writeText(codeText);
      mainCopyStatus.textContent = 'تم نسخ كود Main إلى الحافظة.';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(mainCode);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      mainCopyStatus.textContent = 'حدّد الكود الظاهر ثم استخدم Ctrl+C للنسخ.';
    }
  });

  makeInitialHistory();
})();
