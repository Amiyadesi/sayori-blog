(() => {
  if (new URLSearchParams(location.search).get('paper') !== '0617') return;
  document.documentElement.dataset.p34 = 'desk';
  window.addEventListener('p34:entry-error', () => {
    const notice = document.createElement('p');
    notice.setAttribute('role', 'alert');
    notice.textContent = '她的空间没能打开，请刷新重试。原网页仍可使用。';
    document.body.prepend(notice);
  });
})();
