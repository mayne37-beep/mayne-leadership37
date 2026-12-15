(() => {
  'use strict';

  const defaultChoice = 'studio:browser-default';

  function availableVoices(localOnly = false) {
    return [...(window.speechSynthesis?.getVoices() || [])]
      .filter(voice => !localOnly || voice.localService)
      .sort((a, b) => a.name.localeCompare(b.name) || a.lang.localeCompare(b.lang));
  }

  function chooseVoice(voices, person, selection, localOnly) {
    if (selection) {
      const chosen = voices.find(voice => voice.voiceURI === selection);
      return chosen || (localOnly ? voices.find(voice => voice.default) || voices[0] : null);
    }
    const preferred = voices
      .filter(voice => voice.localService && /^en(?:[-_]|$)/i.test(voice.lang))
      .sort((a, b) => voiceRank(b) - voiceRank(a));
    return preferred.length ? preferred[person % preferred.length] : localOnly ? voices[0] : null;
  }

  function voiceRank(voice) {
    return /natural|neural|premium|enhanced/i.test(voice.name) ? 1 : 0;
  }

  function utterance(text, person, selection, { localOnly = false, rate = 1, volume = 1 } = {}) {
    if (!window.SpeechSynthesisUtterance || !window.speechSynthesis?.speak) return null;
    const voice = chooseVoice(availableVoices(localOnly), person, selection, localOnly);
    if (!voice && (localOnly || !selection)) return null;
    const spoken = new window.SpeechSynthesisUtterance(text);
    if (voice) {
      spoken.voice = voice;
      spoken.lang = voice.lang;
    }
    spoken.rate = rate;
    spoken.volume = volume;
    return spoken;
  }

  function render(container, people, ids, selections, { localOnly = false, onSelect, onPreview }) {
    const document = container.ownerDocument;
    const voices = availableVoices(localOnly);
    const voiceIds = new Set(voices.map(voice => voice.voiceURI));
    container.replaceChildren();
    for (const person of ids) {
      const row = document.createElement('div');
      row.className = 'field';
      const label = document.createElement('label');
      label.textContent = people[person].name;
      const select = document.createElement('select');
      select.setAttribute('aria-label', people[person].name + ' browser voice');
      select.add(new Option('Automatic on-device voice', ''));
      select.add(new Option(localOnly ? 'Default on-device voice' : 'Browser default', defaultChoice));
      for (const voice of voices) {
        const detail = voice.localService ? 'on-device' : 'online';
        select.add(new Option(voice.name + ' · ' + voice.lang + ' · ' + detail, voice.voiceURI));
      }
      const saved = selections?.[person] || '';
      if (saved && saved !== defaultChoice && !voiceIds.has(saved)) {
        select.add(new Option('Saved voice unavailable on this device', saved));
      }
      select.value = saved;
      select.addEventListener('change', () => onSelect(person, select.value));
      label.append(select);
      const preview = document.createElement('button');
      preview.type = 'button';
      preview.textContent = 'Preview voice';
      preview.setAttribute('aria-label', 'Preview ' + people[person].name + ' browser voice');
      preview.addEventListener('click', () => onPreview(person, select.value));
      row.append(label, preview);
      container.append(row);
    }
  }

  function savedSelections(selections, ids) {
    return Object.fromEntries(ids.flatMap(person => {
      const value = selections?.[person];
      return typeof value === 'string' && value.length > 0 && value.length <= 512 ? [[person, value]] : [];
    }));
  }

  async function embed(copy) {
    const script = copy.querySelector('#interviewBrowserVoices[src]');
    if (!script) return;
    const response = await fetch(script.getAttribute('src'), { credentials: 'omit' });
    if (!response.ok) throw Error('Could not include browser voice selection in the HTML export.');
    script.removeAttribute('src');
    script.textContent = await response.text();
  }

  window.MayneInterviewBrowserVoices = { defaultChoice, utterance, render, savedSelections, embed };
})();
