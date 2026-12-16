# Laboratório Git — 2.10.0

A instalação inicial preserva a interface existente e mantém o applicationId. O APK contém os componentes Android, ONNX/Harrier e uma cópia completa da interface. As revisões web posteriores podem ser usadas sem Gradle, assinatura APK ou reinstalação.

## Uso
1. Instale o APK 2.10.0-lab auditado. Faça backup antes de substituir uma instalação com certificado diferente.
2. Abra Configurações → Laboratório Git → Sincronizar com Git → Sincronizar.
3. A revisão aprovada é baixada, validada, instalada em armazenamento privado e então a interface reinicia. Não é necessário internet para pesquisar depois disso.
4. O diálogo apresenta a revisão ativa e permite voltar à anterior ou restaurar a interface integrada. Se a tela estiver inutilizável, mantenha Volume– pressionado até abrir o diálogo nativo; a inicialização sem confirmação também tenta retornar automaticamente à revisão anterior.
5. O canal não sincroniza nem envia letras, dados pessoais, preferências, repertório, índice pessoal ou consultas; sincroniza apenas a aplicação.

## Desenvolvimento
- Alterações de HTML, JS, CSS e demais assets web na branch `feat/icm2027-categorias` acionam os gates de fontes, código, regressão e relevância, sem Gradle. Testes/documentação também podem disparar uma publicação. O GitHub Actions publica `bundle.zip` e `manifest.properties` juntos em `lab-updates` depois da aprovação. Um acionamento manual gera APK auditado.
- Mudanças Android, Java, recursos, Gradle, conformidade Harrier e outros arquivos fora do escopo web mantêm a compilação e auditoria nativas. Incremente versão para mudanças nativas. Fingerprint de SHA-256 calculado sobre entradas nativas no Gradle e no empacotador impede que um APK incompatível aplique o bundle. A versão do APK não muda ao sincronizar; o SHA da interface muda.
- O pacote integral é mantido em `filesDir/lab-web`, separado de todos os dados de biblioteca. O WebView continua na origem HTTPS local original `appassets.androidplatform.net`; não se carrega código diretamente de uma página remota. Download limitado e verificado antes da promoção; revisão anterior retida e restauração na falha de inicialização. O código e os dados pessoais existentes não devem sofrer migrações destrutivas sem plano de restauração.
- O laboratório confia no repositório e HTTPS do GitHub. SHA-256 verifica integridade, não constitui assinatura independente. Proteger acessos de escrita e canal é essencial. Não incluir chaves ou tokens no APK, nem adicionar URLs de atualização configuráveis.
