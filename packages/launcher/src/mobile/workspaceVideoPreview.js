{
  const text = (zh, en) => window.__okwLocale?.text(zh, en) ?? en;
  const fail = () => new Error(text('无法读取此工作区视频。', 'Could not read this workspace video.'));
  window.__okwReadWorkspaceVideo = async (path, download) => {
    if (!download) throw fail();
    const url = new URL(download, location.href);
    if (url.origin !== location.origin || !url.pathname.startsWith('/api/v1/sessions/')) throw fail();
    const authorization = window.__okwNavigationAuthorization?.();
    if (!authorization) throw fail();
    const response = await fetch('/__open-kimi-mobile/workspace-video' + url.pathname, {
      method: 'POST', headers: { authorization }, mode: 'same-origin', credentials: 'same-origin', redirect: 'error',
    });
    if (!response.ok) throw fail();
    const ticket = await response.json();
    if (!/^\/__open-kimi-mobile\/workspace-video\/play\/[\da-f-]{36}$/.test(ticket.url)) throw fail();
    return { path, content: '', encoding: 'utf-8', isBinary: true, mime: 'video/mp4', size: Number(ticket.size),
      okwWorkspaceVideo: ticket.url };
  };
}
