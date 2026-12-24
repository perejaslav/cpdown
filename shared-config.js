// Shared defaults for the options page and the injected toast UI.
(function (root) {
  root.CPDOWN_CONFIG = {
    promptTemplates: [
      { name: 'Краткий конспект', text: 'Сделай краткий конспект этого материала по пунктам.' },
      { name: '5 главных мыслей', text: 'Выдели 5 главных мыслей из этого материала и кратко поясни каждую.' },
      { name: 'Статья на русском', text: 'Преобразуй этот транскрипт в связную статью на русском языке. Сохрани все факты без исключения: цифры, даты, имена, названия, примеры, аргументы и выводы. Ничего не сокращай и не обобщай до потери деталей, ничего не добавляй от себя. Убери только слова-паразиты, повторы и оговорки. Раздели текст на логичные разделы с подзаголовками.' },
      { name: 'Перевод на русский', text: 'Переведи этот текст на русский язык, сохранив смысл и структуру.' }
    ],
    // input: the chat's message box, used for auto-paste (content-scripts/ai-paste.js)
    aiSites: [
      { id: 'chatgpt', name: 'ChatGPT', short: 'GPT', color: '#10a37f', url: 'https://chatgpt.com/', input: '#prompt-textarea[contenteditable="true"]' },
      { id: 'claude', name: 'Claude', short: 'C', color: '#c96442', url: 'https://claude.ai/new', input: '.ProseMirror[contenteditable="true"]' },
      { id: 'qwen', name: 'Qwen', short: 'Q', color: '#615ced', url: 'https://chat.qwen.ai/' },
      { id: 'deepseek', name: 'DeepSeek', short: 'DS', color: '#4d6bfe', url: 'https://chat.deepseek.com/' },
      { id: 'gemini', name: 'Gemini', short: 'G', color: '#1a73e8', url: 'https://gemini.google.com/app', input: 'rich-textarea .ql-editor' },
      { id: 'glm', name: 'GLM', short: 'GLM', color: '#64748b', url: 'https://chat.z.ai/' }
    ],
    cleanupPhrases: [
      'подпишитесь', 'подписывайтесь', 'подписаться на', 'читайте также', 'читать также',
      'смотрите также', 'поделиться', 'поделитесь', 'оставьте комментарий', 'комментарии',
      'мы используем cookie', 'мы используем файлы cookie', 'принять cookie', 'реклама',
      'вам также может понравиться', 'похожие статьи', 'похожие материалы',
      'subscribe', 'sign up for', 'newsletter', 'read also', 'read more', 'related articles',
      'related posts', 'you may also like', 'share this', 'share on', 'leave a comment',
      'comments', 'we use cookies', 'accept cookies', 'advertisement', 'sponsored'
    ]
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
