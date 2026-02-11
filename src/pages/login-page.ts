export function getLoginPage(title: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Login - ${title}</title>
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-gray-900 text-white min-h-screen flex items-center justify-center p-8">
  <div class="bg-gray-800 rounded-lg p-8 max-w-sm w-full">
    <h1 class="text-2xl font-bold mb-2 text-center">📺 ${title}</h1>
    <p class="text-gray-500 text-sm mb-6 text-center">Krioskium Manager</p>
    <form method="POST" action="/login">
      <input type="password" name="password" placeholder="Password" autofocus
        class="w-full px-4 py-3 rounded-lg bg-gray-700 border border-gray-600 mb-4 focus:outline-none focus:border-blue-500" />
      <button type="submit"
        class="w-full bg-blue-600 hover:bg-blue-700 px-4 py-3 rounded-lg font-medium transition">
        Login
      </button>
    </form>
    <p id="error" class="text-red-500 text-sm mt-4 text-center hidden">Invalid password</p>
  </div>
  <script>
    if (location.search.includes('error=1')) {
      document.getElementById('error').classList.remove('hidden');
    }
  </script>
</body>
</html>`;
}
