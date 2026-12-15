(() => {
  'use strict';

  const category = 'Class practice';
  const questions = [
    {
      id: 'question_029',
      text: 'Tell us about a time you identified a flaw in a process or program. How did you analyze the root cause, and how did you implement a solution?',
    },
    {
      id: 'question_030',
      text: 'Tell us about a time you had to address a performance issue with a subordinate, colleague, or team. What steps did you take, and what was the outcome?',
    },
    {
      id: 'question_031',
      text: 'Investigations often present multiple, potentially conflicting leads or avenues of inquiry simultaneously. Describe a complex investigation you led or participated in where you had to decide which avenue to prioritize. What specific criteria did you use to evaluate those paths, why did you select the path you ultimately chose, and what was the final outcome?',
    },
    {
      id: 'question_032',
      text: 'Describe a problem you have encountered during your career for which you needed to generate several potential solutions. What factors did you consider in choosing your solution, and was it successful?',
    },
    {
      id: 'question_033',
      text: 'Describe a time when you identified a problem within your team or in your office. What did you do to help solve that problem?',
    },
    {
      id: 'question_034',
      text: 'Describe a time when you were asked to review a colleague’s work product and found significant changes that needed to be made. How did you deliver the feedback, and how was it received?',
    },
    {
      id: 'question_035',
      text: 'Describe a time when it was necessary to adjust your priorities to be flexible and accept another person’s priorities. How did you make the adjustment and what was the overall impact?',
    },
    {
      id: 'question_036',
      text: 'Describe a time when you built a productive working relationship with partners external to HSI, such as federal, local, or international agencies. What made the relationships productive?',
    },
    {
      id: 'question_037',
      text: 'Describe a time when you had to collaborate with another agency or office with which there had been negative experiences in the past. What did you do to improve relationships?',
    },
  ];

  const recordings = new Map(questions.map(({ id, text }) => [text, {
    key: id,
    script: text,
    url: `/assets/interview-panel/class-practice-audio/${id}.mp3`,
  }]));

  function recordingFor(text) {
    return recordings.get(text);
  }

  function comparableText(text) {
    return text.trim().toLowerCase().replaceAll('’', "'").replace(/\s+/g, ' ');
  }

  function addToBank(bank) {
    const ids = new Set(bank.map(question => question.id));
    const texts = new Set(bank.map(question => comparableText(question.text)));
    const added = questions
      .filter(question => !ids.has(question.id) && !texts.has(comparableText(question.text)))
      .map(question => ({ ...question, category, followups: [] }));
    return [...bank, ...added];
  }

  function updateSavedBank(bank, readLocal, saveLocal) {
    const appliedKey = 'mayne-interview-class-practice-v1';
    if (readLocal(appliedKey, false)) return bank;
    const updated = bank && addToBank(bank);
    if (!updated || saveLocal('mayne-interview-bank-v1', updated)) saveLocal(appliedKey, true);
    return updated;
  }

  window.MayneInterviewBankAdditions = { addToBank, updateSavedBank, recordingFor };
})();
