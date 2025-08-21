export function extractCode(htmlContent: NodeListOf<Element>) {
  // Extract the text content of each line with the 'view-line' class
  const code = Array.from(htmlContent)
    .map((line) => line.textContent || '') // Ensure textContent is not null
    .join('\n');

  return code
}

export function extractTopSolution(): string | null {
  if (window.location.pathname.includes('/solutions/')) {
    // Get the main container by class
    const mainContainer = document.querySelector('div.relative.h-full.overflow-auto.transition-opacity');
    if (mainContainer) {
      const allBreakWords = mainContainer.querySelectorAll('div.break-words');
      let combined = '';
      allBreakWords.forEach(el => {
        const text = (el as HTMLElement).innerText.trim();
        if (text) {
          combined += text + '\n\n';
        }
      });
      if (combined.trim().length > 0) {
        return combined.trim();
      }
    }
    // Fallback: any .break-words on the page
    const anyBreakWords = document.querySelectorAll('.break-words');
    let combined = '';
    anyBreakWords.forEach(el => {
      const text = (el as HTMLElement).innerText.trim();
      if (text) {
        combined += text + '\n\n';
      }
    });
    if (combined.trim().length > 0) {
      return combined.trim();
    }
  } else {
    // On main problem page: index 1 is the first community solution (skip locked)
    const containers = document.querySelectorAll('div.relative.flex.w-full.flex-col.p-4.pb-8.gap-4');
    if (containers.length > 1) {
      const allBreakWords = containers[1].querySelectorAll('.break-words');
      let combined = '';
      allBreakWords.forEach(el => {
        const text = (el as HTMLElement).innerText.trim();
        if (text) {
          combined += text + '\n\n';
        }
      });
      if (combined.trim().length > 0) {
        return combined.trim();
      }
      // Fallback: use the whole container text
      return (containers[1] as HTMLElement).innerText.trim() || null;
    }
  }
  return null;
}
