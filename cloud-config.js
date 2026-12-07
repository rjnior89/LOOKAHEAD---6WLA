// Configuração padrão opcional para publicação do Quadro 6WLA na nuvem.
// Se você preencher "firebaseConfig" abaixo antes de subir para Netlify / GitHub Pages / Vercel,
// qualquer pessoa que abrir o link do site já entra conectada automaticamente (sem precisar colar config).
// Caso prefira, você também pode configurar direto pela interface no botão "Compartilhar Online"
// e usar o link de convite gerado pelo sistema.

window.LOOKAHEAD_CLOUD_DEFAULT = {
  boardId: "lookahead-6wla-principal",
  firebaseConfig: null
  /*
  firebaseConfig: {
    apiKey: "SUA_API_KEY",
    authDomain: "seu-projeto.firebaseapp.com",
    databaseURL: "https://lookahead--6wla-default-rtdb.firebaseio.com/",
    projectId: "seu-projeto",
    storageBucket: "seu-projeto.appspot.com",
    messagingSenderId: "000000000000",
    appId: "1:000000000000:web:000000000000"
  }
  */
};
