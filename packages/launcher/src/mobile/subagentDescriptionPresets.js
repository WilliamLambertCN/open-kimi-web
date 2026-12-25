{
  const presets = {
    zh: [
      { label: '大哥 · 难题攻坚', text: '大哥：适合复杂推理、疑难排查和方案审查；能力较强但响应较慢，简单执行任务优先交给小弟。' },
      { label: '小弟 · 快速执行', text: '小弟：适合目标明确的简单实现、批量修改与整理；执行较快但复杂推理能力有限，遇到难题及时交给大哥。' },
    ],
    en: [
      { label: 'Big brother · Hard problems', text: 'Big brother: Use for complex reasoning, difficult debugging, and ' +
        'design review. Stronger but slower; leave simple execution tasks to little brother.' },
      { label: 'Little brother · Fast tasks', text: 'Little brother: Use for well-defined simple implementations, ' +
        'batch edits, and organization. Fast but weaker at complex reasoning; hand difficult problems to big brother.' },
    ],
  };
  window.__okwSubagentDescriptionPresets = (locale) => presets[locale] ?? presets.en;
}
