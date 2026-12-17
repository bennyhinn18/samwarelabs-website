export function onRequest() {
  return new Response('google-site-verification: google5e042c84bf8dd26a.html', {
    status: 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'public, max-age=0, must-revalidate',
    },
  });
}
