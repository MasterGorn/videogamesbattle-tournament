// French source | Spanish | Portuguese (Portugal) | Japanese | Simplified Chinese | German | Italian
const rows = `
L’arène|Arena|Arena|アリーナ|竞技场|Arena|Arena
Les poules|Grupos|Grupos|グループ|小组赛|Gruppen|Gironi
Le tableau|Cuadro|Quadro|トーナメント表|对阵表|Turnierbaum|Tabellone
Les jeux|Juegos|Jogos|ゲーム一覧|游戏列表|Spiele|Giochi
Propositions|Candidaturas|Propostas|推薦|提名|Vorschläge|Proposte
Moi|Perfil|Perfil|プロフィール|个人主页|Profil|Profilo
Langue|Idioma|Idioma|言語|语言|Sprache|Lingua
Le concept|Cómo funciona|Como funciona|大会について|赛事介绍|So funktioniert’s|Come funziona
Mon parcours|Mi perfil|O meu perfil|マイページ|我的主页|Mein Profil|Il mio profilo
Rejoindre le tournoi|Unirse al torneo|Participar no torneio|大会に参加|参加比赛|Mitmachen|Partecipa al torneo
Règles et méthode|Reglas y metodología|Regras e metodologia|ルールと選考方法|规则与评选方法|Regeln und Auswahl|Regole e selezione
Confidentialité|Privacidad|Privacidade|プライバシー|隐私|Datenschutz|Privacy
À propos|Acerca de|Sobre o torneio|大会概要|关于赛事|Über das Turnier|Informazioni
À lire dans la presse jeux vidéo|Prensa de videojuegos|Imprensa de videojogos|ゲームメディア|游戏媒体|Spielemedien|Stampa videoludica
Sponsors|Patrocinadores|Patrocinadores|スポンサー|赞助商|Sponsoren|Sponsor
Le tournoi des jeux cultes|El torneo de los juegos de culto|O torneio dos jogos de culto|名作ゲームトーナメント|经典游戏锦标赛|Das Turnier der Kultspiele|Il torneo dei giochi cult
De toutes les générations et de toutes les consoles, 256 jeux s’affrontent. À chaque duel, vote pour celui que tu préfères.|256 juegos de todas las generaciones y plataformas compiten. Vota por tu favorito en cada duelo.|256 jogos de várias gerações e plataformas competem. Vota no teu favorito em cada duelo.|世代や機種を超えた256作品が対戦。各対戦で好きな作品に投票しよう。|来自各个世代与平台的256款游戏同台竞技。每场选出你最喜欢的一款。|256 Spiele aller Generationen und Plattformen treten an. Stimme in jedem Duell für deinen Favoriten.|256 giochi di ogni generazione e piattaforma si sfidano. Vota il tuo preferito in ogni incontro.
Lire les règles|Leer las reglas|Ler as regras|ルールを読む|阅读规则|Regeln lesen|Leggi le regole
Voir le duel|Ver el duelo|Ver o duelo|対戦を見る|查看对决|Duell ansehen|Vedi la sfida
Début prévu|Inicio previsto|Início previsto|開催予定|计划开赛|Geplanter Start|Inizio previsto
Aperçu des 250 jeux présélectionnés|Un vistazo a los 250 juegos preseleccionados|Uma amostra dos 250 jogos pré-selecionados|事前選出250作品の一部|250款预选游戏抢先看|Vorschau auf die 250 vorausgewählten Spiele|Anteprima dei 250 giochi preselezionati
Voir les 250 jeux présélectionnés|Ver los 250 juegos preseleccionados|Ver os 250 jogos pré-selecionados|事前選出250作品を見る|查看250款预选游戏|Alle 250 vorausgewählten Spiele ansehen|Vedi i 250 giochi preselezionati
Vérifie la liste avant de proposer un jeu.|Consulta la lista antes de proponer un juego.|Consulta a lista antes de propor um jogo.|推薦する前に一覧を確認しよう。|提名前请先查看列表。|Prüfe die Liste, bevor du ein Spiel vorschlägst.|Controlla l’elenco prima di proporre un gioco.
Sélection Metacritic|Selección Metacritic|Seleção Metacritic|Metacritic選出|Metacritic评选|Metacritic-Auswahl|Selezione Metacritic
Tous les jeux|Todos los juegos|Todos os jogos|すべてのゲーム|全部游戏|Alle Spiele|Tutti i giochi
jeux|juegos|jogos|作品|款游戏|Spiele|giochi
poules|grupos|grupos|グループ|个小组|Gruppen|gironi
qualifiés|clasificados|apurados|進出枠|晋级名额|Qualifizierte|qualificati
champion|campeón|campeão|優勝作品|冠军|Sieger|vincitore
Voir les propositions|Ver candidaturas|Ver propostas|推薦を見る|查看提名|Vorschläge ansehen|Vedi le proposte
Le format du tournoi|Formato del torneo|Formato do torneio|大会形式|比赛形式|Turnierformat|Formato del torneo
Toutes les règles|Todas las reglas|Todas as regras|すべてのルール|全部规则|Alle Regeln|Tutte le regole
Huit jeux par poule. Chaque jeu affronte les sept autres. Les quatre premiers se qualifient.|Ocho juegos por grupo. Cada uno se enfrenta a los otros siete. Pasan los cuatro primeros.|Oito jogos por grupo. Cada um enfrenta os outros sete. Os quatro primeiros apuram-se.|1グループ8作品の総当たり戦。上位4作品が進出します。|每组八款游戏进行循环赛，前四名晋级。|Acht Spiele pro Gruppe, jeder gegen jeden. Die besten vier kommen weiter.|Otto giochi per girone, tutti contro tutti. Passano i primi quattro.
Voir les poules|Ver grupos|Ver grupos|グループを見る|查看分组|Gruppen ansehen|Vedi i gironi
La double élimination|Doble eliminación|Dupla eliminação|ダブルエリミネーション|双败淘汰赛|Doppel-K.-o.|Doppia eliminazione
Les 128 qualifiés ont droit à une seconde chance. La deuxième défaite les élimine.|Los 128 clasificados tienen una segunda oportunidad. Quedan eliminados tras dos derrotas.|Os 128 apurados têm uma segunda oportunidade. A segunda derrota elimina-os.|128作品が進出し、2敗で敗退となります。|128款晋级游戏有两次机会，输两场即淘汰。|Die 128 Qualifizierten scheiden erst nach der zweiten Niederlage aus.|I 128 qualificati hanno una seconda possibilità. La seconda sconfitta li elimina.
Voir le tableau|Ver el cuadro|Ver o quadro|対戦表を見る|查看对阵表|Turnierbaum ansehen|Vedi il tabellone
La grande finale|Gran final|Grande final|グランドファイナル|总决赛|Grand Final|Gran finale
Le vainqueur du tableau principal affronte celui du repêchage.|El ganador del cuadro superior se enfrenta al del cuadro inferior.|O vencedor do quadro superior enfrenta o vencedor do quadro inferior.|勝者側と敗者側の勝者が対戦します。|胜者组冠军对阵败者组冠军。|Die Sieger der oberen und unteren Runde treffen aufeinander.|Il vincitore del tabellone superiore affronta quello del tabellone inferiore.
Mode local · Votes de test|Modo local · Votos de prueba|Modo local · Votos de teste|ローカルモード・テスト投票|本地模式 · 测试投票|Lokaler Modus · Teststimmen|Modalità locale · Voti di prova
Les choix de la communauté|Elección de la comunidad|Escolhas da comunidade|コミュニティ推薦枠|社区推荐|Community-Auswahl|Scelte della community
Proposer un jeu|Proponer un juego|Propor um jogo|ゲームを推薦する|提名游戏|Spiel vorschlagen|Proponi un gioco
Titre|Título|Título|タイトル|游戏名称|Titel|Titolo
Plateforme|Plataforma|Plataforma|機種|平台|Plattform|Piattaforma
Année de sortie|Año de lanzamiento|Ano de lançamento|発売年|发行年份|Erscheinungsjahr|Anno di uscita
Ajouter la proposition|Enviar propuesta|Enviar proposta|推薦を送信|提交提名|Vorschlag einreichen|Invia la proposta
Me connecter|Iniciar sesión|Iniciar sessão|ログイン|登录|Anmelden|Accedi
La sélection communautaire est terminée.|La votación de la comunidad ha terminado.|A votação da comunidade terminou.|コミュニティ投票は終了しました。|社区投票已结束。|Die Community-Abstimmung ist beendet.|La votazione della community è terminata.
Les propositions|Candidaturas|Propostas|推薦作品|提名列表|Vorschläge|Proposte
Aucune proposition pour le moment.|Todavía no hay propuestas.|Ainda não há propostas.|まだ推薦はありません。|暂时没有提名。|Es gibt noch keine Vorschläge.|Non ci sono ancora proposte.
Retenu|Seleccionado|Selecionado|選出済み|已入选|Ausgewählt|Selezionato
Soutenir|Votar|Votar|投票する|投票|Abstimmen|Vota
Retirer mon soutien|Retirar mi voto|Retirar o meu voto|投票を取り消す|撤回投票|Stimme zurückziehen|Ritira il voto
soutiens utilisés|votos utilizados|votos utilizados|票を使用|票已使用|Stimmen vergeben|voti usati
votes|votos|votos|票|票|Stimmen|voti
Un jeu, une plateforme, une année…|Un juego, una plataforma, un año…|Um jogo, uma plataforma, um ano…|ゲーム名・機種・発売年…|游戏、平台或年份…|Spiel, Plattform oder Jahr …|Un gioco, una piattaforma, un anno…
Trier les jeux|Ordenar juegos|Ordenar jogos|並べ替え|游戏排序|Spiele sortieren|Ordina i giochi
Meilleur Metascore|Mayor Metascore|Melhor Metascore|Metascore順|最高Metascore|Höchster Metascore|Metascore più alto
Plus récents|Más recientes|Mais recentes|新しい順|最新发行|Neueste zuerst|Più recenti
Ordre alphabétique|Orden alfabético|Ordem alfabética|タイトル順|按名称排序|Alphabetisch|Ordine alfabetico
Mes favoris|Mis favoritos|Os meus favoritos|お気に入り|我的收藏|Meine Favoriten|I miei preferiti
Voir plus de légendes|Ver más juegos|Ver mais jogos|さらに表示|加载更多游戏|Weitere Spiele anzeigen|Mostra altri giochi
Aucun jeu trouvé. Essaie un autre titre.|No se encontraron juegos. Prueba con otro título.|Não foram encontrados jogos. Experimenta outro título.|ゲームが見つかりません。別のタイトルで検索してください。|未找到游戏，请尝试其他名称。|Keine Spiele gefunden. Suche nach einem anderen Titel.|Nessun gioco trovato. Prova un altro titolo.
La méthode de sélection|Método de selección|Método de seleção|選考方法|评选方法|Auswahlverfahren|Metodo di selezione
Choix de la communauté|Elección de la comunidad|Escolha da comunidade|コミュニティ選出|社区推荐|Community-Auswahl|Scelta della community
Fermer|Cerrar|Fechar|閉じる|关闭|Schließen|Chiudi
Les légendes ont besoin de ta voix.|Inicia sesión para votar|Inicia sessão para votar|ログインして投票|登录后投票|Zum Abstimmen anmelden|Accedi per votare
Ton adresse e-mail|Tu correo electrónico|O teu e-mail|メールアドレス|电子邮箱|Deine E-Mail-Adresse|Il tuo indirizzo e-mail
Recevoir mon lien|Recibir mi enlace|Receber a ligação|ログインリンクを受け取る|获取登录链接|Link anfordern|Ricevi il link
Regarde ta boîte mail.|Revisa tu correo.|Consulta o teu e-mail.|メールを確認してください。|请查看邮箱。|Schau in dein Postfach.|Controlla la tua posta.
Entrer dans l’arène|Iniciar sesión|Iniciar sessão|ログイン|登录|Anmelden|Accedi
Ton accès de test est prêt.|Tu acceso de prueba está listo.|O acesso de teste está pronto.|テストログインの準備ができました。|测试登录已就绪。|Dein Testzugang ist bereit.|L’accesso di prova è pronto.
Quel jeu préfères-tu ?|¿Qué juego prefieres?|Qual é o teu jogo preferido?|どちらのゲームが好きですか？|你更喜欢哪款游戏？|Welches Spiel gefällt dir besser?|Quale gioco preferisci?
Je vote pour ce jeu|Votar por este juego|Votar neste jogo|このゲームに投票|投票给这款游戏|Für dieses Spiel stimmen|Vota questo gioco
Tous les duels|Todos los duelos|Todos os duelos|すべての対戦|全部对决|Alle Duelle|Tutte le sfide
Passer ce duel|Saltar este duelo|Saltar este duelo|この対戦をスキップ|跳过这场对决|Duell überspringen|Salta questa sfida
Duel suivant|Siguiente duelo|Próximo duelo|次の対戦|下一场对决|Nächstes Duell|Prossima sfida
Résultat du duel|Resultado del duelo|Resultado do duelo|対戦結果|对决结果|Duellergebnis|Risultato della sfida
Vainqueurs|Cuadro superior|Quadro superior|勝者側|胜者组|Gewinnerseite|Tabellone superiore
Repêchage|Cuadro inferior|Quadro inferior|敗者側|败者组|Verliererseite|Tabellone inferiore
Grande finale|Gran final|Grande final|グランドファイナル|总决赛|Grand Final|Gran finale
PHASE DE POULES|FASE DE GRUPOS|FASE DE GRUPOS|グループステージ|小组赛|GRUPPENPHASE|FASE A GIRONI
Terminé|Finalizado|Terminado|終了|已结束|Abgeschlossen|Concluso
Voir les résultats|Ver resultados|Ver resultados|結果を見る|查看结果|Ergebnisse ansehen|Vedi i risultati
Jeu|Juego|Jogo|ゲーム|游戏|Spiel|Gioco
Voix|Votos|Votos|得票|票数|Stimmen|Voti
LES RÈGLES DU JEU|REGLAS|REGRAS|ルール|比赛规则|REGELN|REGOLE
Une couronne. Des règles claires.|Reglas del torneo|Regras do torneio|大会ルール|比赛规则|Turnierregeln|Regole del torneo
256 jeux, 32 poules, 128 qualifiés|256 juegos, 32 grupos, 128 clasificados|256 jogos, 32 grupos, 128 apurados|256作品、32グループ、128作品が進出|256款游戏，32个小组，128个晋级名额|256 Spiele, 32 Gruppen, 128 Qualifizierte|256 giochi, 32 gironi, 128 qualificati
Une fois les 28 duels de la poule terminés, les jeux à égalité de points sont départagés par le nombre total de voix reçues sur leurs sept duels. Si ce total est identique, le meilleur rang initial l’emporte.|Tras los 28 duelos del grupo, los empates a puntos se resuelven por el total de votos de los siete duelos de cada juego. Si persiste el empate, prevalece la mejor posición inicial.|Após os 28 duelos do grupo, os empates em pontos resolvem-se pelo total de votos nos sete duelos de cada jogo. Se o empate persistir, prevalece a melhor posição inicial.|全28試合終了後、勝ち点が同じ場合は各作品の7試合の総得票数で順位を決めます。総得票数も同じ場合は当初のシード順が上の作品を優先します。|小组28场比赛结束后，积分相同的游戏按各自七场比赛的总得票数排名。若总票数仍相同，初始种子排名较高者优先。|Nach allen 28 Gruppenduellen entscheidet bei Punktgleichheit die Summe der Stimmen aus den sieben Duellen eines Spiels. Ist auch diese gleich, zählt die bessere Startplatzierung.|Al termine delle 28 sfide del girone, a parità di punti contano i voti totali nelle sette sfide di ciascun gioco. In caso di ulteriore parità prevale la posizione iniziale migliore.
10 000 voix. Deux semaines. Ensemble.|10 000 votos y dos semanas|10 000 votos e duas semanas|1万票と2週間|一万票与两周|10.000 Stimmen und zwei Wochen|10.000 voti e due settimane
Un duel ne peut se terminer qu’après|Un duelo solo puede cerrarse tras|Um duelo só pode terminar após|対戦の終了には、|对决结束需要满足|Ein Duell kann erst enden nach|Una sfida può concludersi solo dopo
14 jours complets depuis son ouverture ET au moins 10 000 votes valides|14 días completos y al menos 10 000 votos válidos|14 dias completos e pelo menos 10 000 votos válidos|開始から14日間の経過と1万票以上の有効票|开放满14天且至少收到一万张有效选票|14 vollen Tagen und mindestens 10.000 gültigen Stimmen|14 giorni completi e almeno 10.000 voti validi
, avec un score qui départage les jeux. Atteindre un seul seuil ne suffit jamais. Aucun plafond de durée : sans assez de votes, le duel continue.|, con un juego por delante. La votación sigue abierta hasta que se cumplan ambas condiciones.|, com um jogo em vantagem. A votação continua até se cumprirem ambas as condições.|が必要です。同票の場合や条件を満たさない場合は投票を継続します。|，同时必须有一款游戏领先。未达到条件时将继续投票。|, sofern ein Spiel vorne liegt. Bis dahin bleibt die Abstimmung offen.|, con un gioco in vantaggio. La votazione prosegue finché le condizioni sono soddisfatte.
Une voix, un choix, par duel.|Un voto por duelo|Um voto por duelo|1対戦につき1票|每场对决限投一票|Eine Stimme pro Duell|Un voto per sfida
Aller au contenu|Saltar al contenido|Saltar para o conteúdo|本文に移動|跳转至正文|Zum Inhalt springen|Vai al contenuto
Se déconnecter|Cerrar sesión|Terminar sessão|ログアウト|退出登录|Abmelden|Esci
Exporter mes données|Exportar mis datos|Exportar os meus dados|データを出力|导出我的数据|Meine Daten exportieren|Esporta i miei dati
Supprimer mon compte|Eliminar mi cuenta|Apagar a minha conta|アカウントを削除|删除账号|Mein Konto löschen|Elimina il mio account
Aucun duel ouvert pour le moment.|No hay duelos abiertos por ahora.|Ainda não há duelos abertos.|投票中の対戦はありません。|暂无开放的对决。|Zurzeit gibt es keine offenen Duelle.|Non ci sono sfide aperte.
Duel terminé|Duelo finalizado|Duelo terminado|対戦終了|对决已结束|Duell beendet|Sfida conclusa
En attente du lancement|A la espera del inicio|A aguardar o início|開始待ち|等待开始|Wartet auf den Start|In attesa dell’inizio
nominations_closed|La votación de la comunidad ha terminado.|A votação da comunidade terminou.|コミュニティ投票は終了しました。|社区投票已结束。|Die Community-Abstimmung ist beendet.|La votazione della community è terminata.
invalid_nomination|Indica un título, una plataforma y un año válidos.|Indica um título, uma plataforma e um ano válidos.|有効なタイトル、機種、発売年を入力してください。|请输入有效的游戏名称、平台和发行年份。|Gib einen gültigen Titel, eine Plattform und ein Erscheinungsjahr ein.|Inserisci un titolo, una piattaforma e un anno validi.
duplicate_nomination|Este juego ya está en el catálogo o en las propuestas.|Este jogo já está no catálogo ou nas propostas.|このゲームはすでに一覧または推薦に含まれています。|这款游戏已在目录或提名列表中。|Dieses Spiel steht bereits im Katalog oder bei den Vorschlägen.|Questo gioco è già nel catalogo o tra le proposte.
Publicité|Publicidad|Publicidade|広告|广告|Anzeige|Pubblicità
PROVISOIRE|PROVISIONAL|PROVISÓRIO|暫定|暂定|VORLÄUFIG|PROVVISORIO
Progression des duels de poule|Progreso de los duelos de grupo|Progresso dos duelos de grupo|グループ戦の進捗|小组赛进度|Fortschritt der Gruppenduelle|Avanzamento delle sfide dei gironi
Seuil atteint|Umbral alcanzado|Meta atingida|目標達成|已达门槛|Ziel erreicht|Soglia raggiunta
Un cercle orange indique un duel à 10 000 votes. Tu peux continuer à voter jusqu’à ce que tous les cercles soient orange.|Un círculo naranja marca un duelo con 10 000 votos. Puedes seguir votando hasta que todos estén en naranja.|Um círculo laranja indica um duelo com 10 000 votos. Podes continuar a votar até todos os círculos ficarem laranja.|オレンジの丸は1万票に達した対戦です。すべての丸がオレンジになるまで投票できます。|橙色圆点表示该场对决已收到一万票。在所有圆点变为橙色之前仍可投票。|Ein orangefarbener Kreis markiert ein Duell mit 10.000 Stimmen. Du kannst weiter abstimmen, bis alle Kreise orange sind.|Un cerchio arancione indica una sfida con 10.000 voti. Puoi votare finché tutti i cerchi non diventano arancioni.
places attribuées|plazas asignadas|lugares atribuídos|枠が確定|个名额已确定|Plätze vergeben|posti assegnati
250 jeux sont présélectionnés selon leur Metascore. La communauté en choisit trois. Les trois dernières places sont réservées aux GOTY 2027, 2028 et 2029.|250 juegos se preseleccionan según su Metascore. La comunidad elige tres más. Las tres últimas plazas se reservan para los GOTY de 2027, 2028 y 2029.|O Metascore determina os 250 jogos pré-selecionados. A comunidade escolhe mais três. Os três últimos lugares ficam reservados aos GOTY de 2027, 2028 e 2029.|Metascoreで250作品を事前選出。さらにコミュニティが3作品を選び、残りの3枠には2027年、2028年、2029年のGOTY受賞作が入ります。|按 Metascore 评分预选 250 款游戏，社区另选 3 款。最后 3 个名额留给 2027、2028 和 2029 年的年度游戏（GOTY）。|250 Spiele werden nach Metascore ausgewählt. Die Community wählt drei weitere. Die letzten drei Plätze sind für die GOTY-Gewinner 2027, 2028 und 2029 reserviert.|Il Metascore determina i 250 giochi preselezionati. La community ne sceglie altri tre. Gli ultimi tre posti sono riservati ai GOTY del 2027, 2028 e 2029.
Les trois premiers jeux à atteindre 2 501 votes rejoignent les 250 jeux présélectionnés. Leur place est définitive.|Los tres primeros juegos que alcancen los 2501 votos se unirán a los 250 preseleccionados. Sus plazas son definitivas.|Os três primeiros jogos a atingir 2 501 votos juntam-se aos 250 pré-selecionados. Os lugares são definitivos.|2,501票に到達した先着3作品が、事前選出の250作品に加わります。獲得した枠は確定です。|最先达到 2,501 票的 3 款游戏将与 250 款预选游戏一同参赛。获得的名额不会被取消。|Die ersten drei Spiele mit 2.501 Stimmen ergänzen die 250 vorausgewählten Titel. Ihre Plätze sind sicher.|I primi tre giochi a raggiungere 2.501 voti si uniscono ai 250 preselezionati. I posti sono definitivi.
Tu peux soutenir jusqu’à trois jeux et retirer ton soutien tant que le jeu n’est pas qualifié et que le vote reste ouvert.|Puedes apoyar hasta tres juegos. Puedes retirar tu apoyo mientras la votación siga abierta y el juego aún no se haya clasificado.|Podes apoiar até três jogos. Podes retirar o teu apoio enquanto a votação estiver aberta e o jogo ainda não tiver sido apurado.|最大3作品を応援できます。投票期間中で、まだ出場が決まっていない作品への投票は取り消せます。|最多可支持 3 款游戏。投票结束前，若游戏尚未入选，你可以撤回支持。|Du kannst bis zu drei Spiele unterstützen. Solange die Abstimmung läuft und ein Spiel noch nicht qualifiziert ist, kannst du deine Stimme zurückziehen.|Puoi sostenere fino a tre giochi. Puoi ritirare il sostegno finché il voto è aperto e il gioco non si è ancora qualificato.
Choisir les trois jeux|Elegir tres juegos|Escolher três jogos|3作品を選ぶ|选出 3 款游戏|Drei Spiele wählen|Scegli tre giochi
Voir la sélection|Ver la selección|Ver a seleção|選出状況を見る|查看入选情况|Auswahl ansehen|Vedi la selezione
Connecte-toi pour proposer un jeu et soutenir jusqu’à trois titres.|Inicia sesión para proponer un juego y apoyar hasta tres títulos.|Inicia sessão para propor um jogo e apoiar até três títulos.|ログインするとゲームを推薦し、最大3作品に投票できます。|登录后即可提名游戏，并为最多 3 款游戏投票。|Melde dich an, um Spiele vorzuschlagen und für bis zu drei Titel zu stimmen.|Accedi per proporre un gioco e votare fino a tre titoli.
nomination_limit|Has usado tus tres votos. Retira uno de un juego aún no clasificado para elegir otro.|Já usaste os teus três votos. Retira um voto de um jogo ainda não apurado para escolheres outro.|3票すべて使用済みです。別の作品を選ぶには、出場未確定の作品への投票を取り消してください。|你已用完 3 票。请先撤回对尚未入选游戏的投票，再选择其他游戏。|Du hast alle drei Stimmen vergeben. Ziehe eine Stimme für ein noch nicht qualifiziertes Spiel zurück, um ein anderes zu wählen.|Hai usato tutti e tre i voti. Per scegliere un altro gioco, ritira il voto da un titolo non ancora qualificato.
nomination_selected|Este juego ya tiene una plaza.|Este jogo já garantiu um lugar.|この作品は出場が確定しています。|这款游戏已入选。|Dieses Spiel hat sich bereits qualifiziert.|Questo gioco si è già qualificato.
Places réservées aux jeux de l’année|Plazas reservadas a los juegos del año|Lugares reservados aos jogos do ano|年間最優秀ゲーム受賞枠|年度游戏保留名额|Reservierte Plätze für die Spiele des Jahres|Posti riservati ai giochi dell’anno
Lauréat à venir|Ganador por anunciar|Vencedor por anunciar|受賞作は後日発表|获奖游戏待公布|Gewinner noch offen|Vincitore da annunciare
Voir l’annonce du prix|Ver el anuncio del premio|Ver o anúncio do prémio|受賞発表を見る|查看获奖公告|Zur Preisbekanntgabe|Vedi l’annuncio del premio
Place réservée|Plaza reservada|Lugar reservado|予約枠|保留名额|Reservierter Platz|Posto riservato
Place communautaire|Plaza de la comunidad|Lugar da comunidade|コミュニティ枠|社区名额|Community-Platz|Posto della community
Communauté|Comunidad|Comunidade|コミュニティ|社区|Community|Community
Ce duel s’ouvrira dès que le jeu aura obtenu sa place.|Este duelo se abrirá cuando el juego obtenga su plaza.|O duelo abre assim que o jogo obtiver o seu lugar.|出場作品が決まり次第、対戦が始まります。|游戏入选后，本场对决将开放。|Dieses Duell beginnt, sobald das Spiel seinen Platz erhält.|La sfida si apre non appena il gioco ottiene il posto.
Notes Metacritic du 11 novembre 2026|Puntuaciones de Metacritic del 11 de noviembre de 2026|Notas do Metacritic de 11 de novembro de 2026|Metacritic評価は2026年11月11日時点|Metacritic 评分截至 2026 年 11 月 11 日|Metacritic-Wertungen vom 11. November 2026|Punteggi Metacritic dell’11 novembre 2026
Le verdict appartient aux votants.|Los votantes eligen al ganador.|Os votantes escolhem o vencedor.|勝者を決めるのは投票者です。|由投票者决定冠军。|Die Abstimmenden entscheiden über den Sieg.|Chi vota decide il vincitore.
Les huit jeux de chaque poule s’affrontent en 28 duels. Les quatre premiers rejoignent la phase finale. Les duels des 250 jeux présélectionnés sont ouverts dès le départ. Chaque jeu élu ou lauréat du GOTY ouvre ses sept duels dès son intégration.|Los ocho juegos de cada grupo disputan 28 duelos. Los cuatro primeros pasan a la fase final. Los duelos de los 250 preseleccionados se abren al inicio. Cada juego elegido por la comunidad o ganador del GOTY activa sus siete duelos al incorporarse.|Os oito jogos de cada grupo disputam 28 duelos. Os quatro primeiros passam à fase final. Os duelos dos 250 jogos pré-selecionados abrem no início. Cada escolha da comunidade e cada vencedor do GOTY abre os seus sete duelos quando entra.|各グループ8作品が28試合を戦い、上位4作品が決勝トーナメントに進みます。事前選出された250作品同士の試合は最初から投票できます。コミュニティ選出作とGOTY受賞作は、参加が決まるたびに各7試合が始まります。|每组 8 款游戏进行 28 场对决，前 4 名晋级决赛阶段。250 款预选游戏之间的对决从一开始就开放。社区选出的游戏和 GOTY 获奖游戏一经加入，各自的 7 场对决就会开放。|Die acht Spiele jeder Gruppe treten in 28 Duellen an. Die besten vier kommen weiter. Die Duelle der 250 vorausgewählten Spiele starten sofort. Für jede Community-Auswahl und jeden GOTY-Gewinner starten bei Aufnahme sieben Duelle.|Gli otto giochi di ogni girone si sfidano in 28 duelli. I primi quattro passano alla fase finale. Le sfide dei 250 giochi preselezionati iniziano subito. Ogni gioco eletto e ogni vincitore del GOTY apre i suoi sette duelli appena entra.
La phase finale ne peut commencer qu’après l’intégration du GOTY 2029 et la clôture des 896 duels de poule.|La fase final solo puede empezar tras la incorporación del GOTY de 2029 y el cierre de los 896 duelos de grupo.|A fase final só pode começar após a entrada do GOTY de 2029 e o fim dos 896 duelos de grupo.|決勝トーナメントは2029年のGOTY受賞作が参加し、全896試合のグループ戦が終了してから始まります。|只有在 2029 年 GOTY 获奖游戏加入且全部 896 场小组赛结束后，决赛阶段才会开始。|Die Endrunde kann erst beginnen, wenn der GOTY-Gewinner 2029 dabei ist und alle 896 Gruppenduelle beendet sind.|La fase finale può iniziare solo dopo l’ingresso del GOTY 2029 e la chiusura di tutte le 896 sfide dei gironi.
Le Metascore est la note agrégée des critiques, pas la note des utilisateurs. Pour chaque famille de jeu, la version et la plateforme au Metascore le plus élevé sont retenues. L’année affichée correspond à cette version.|El Metascore reúne las puntuaciones de la crítica. Se elige la versión y plataforma con mayor Metascore de cada familia de juegos. El año corresponde a esa versión.|O Metascore agrega as notas da crítica. Cada família de jogos é representada pela versão e plataforma com maior Metascore. O ano corresponde a essa versão.|Metascoreは批評家による評価の集計です。各シリーズでは最もMetascoreが高いバージョンとプラットフォームを選出し、そのバージョンの発売年を表示します。|Metascore 汇总媒体评分。每个游戏系列选择 Metascore 最高的版本和平台，年份为该版本的发行年份。|Der Metascore fasst die Kritikerwertungen zusammen. Für jede Spielfamilie zählen Version und Plattform mit dem höchsten Metascore. Das Jahr bezieht sich auf diese Version.|Il Metascore aggrega i voti della critica. Per ogni famiglia di giochi si sceglie la versione e la piattaforma con il Metascore più alto. L’anno si riferisce a quella versione.
Les favoris restent sur ton appareil. Les préférences de suivi n’ajoutent aucun vote. La présélection et les règles sont figées au lancement de l’édition.|Los favoritos se guardan en tu dispositivo y no suman votos. La preselección y las reglas quedan fijadas al inicio de la edición.|Os favoritos ficam no teu dispositivo e não contam como votos. A pré-seleção e as regras ficam definidas no início da edição.|お気に入りは端末に保存され、投票数には加算されません。事前選出作品とルールは大会開始時に確定します。|收藏保存在设备上，不计为投票。赛事开始时，预选名单和规则将固定。|Favoriten bleiben auf deinem Gerät und zählen nicht als Stimmen. Die Vorauswahl und die Regeln stehen zu Turnierbeginn fest.|I preferiti restano sul tuo dispositivo e non contano come voti. La preselezione e le regole sono fissate all’inizio del torneo.
Accès privé · Votes officiels|Acceso privado · Votos oficiales|Acesso privado · Votos oficiais|限定公開・公式投票|私人访问 · 正式投票|Privater Zugang · Offizielle Stimmen|Accesso privato · Voti ufficiali
Chaque compte Gmail dispose d’une voix par duel. Ton choix est définitif. Le serveur enregistre tes votes et les scores en base de données. Reconnecte-toi avec le même compte Google pour retrouver tes votes sur tous tes appareils. Tes favoris restent sur cet appareil.|Cada cuenta de Gmail dispone de un voto por duelo. Tu elección es definitiva. El servidor guarda los votos y las puntuaciones en una base de datos. Inicia sesión con la misma cuenta de Google para ver tus votos en cualquier dispositivo. Tus favoritos se guardan en este dispositivo.|Cada conta Gmail tem direito a um voto por duelo. A tua escolha é definitiva. O servidor guarda os votos e as pontuações numa base de dados. Inicia sessão com a mesma conta Google para veres os teus votos em qualquer dispositivo. Os teus favoritos ficam neste dispositivo.|各対戦で投票できるのは Gmail アカウントごとに1回だけです。投票後の変更はできません。投票内容と得点はサーバーのデータベースに保存されます。同じ Google アカウントでログインすれば、どの端末からでも投票履歴を確認できます。お気に入りはこの端末に保存されます。|每个 Gmail 账号每场对决只能投一票，投票后无法更改。投票记录和得分保存在服务器的数据库中。使用同一 Google 账号登录即可在任何设备上查看投票记录。收藏仅保存在当前设备上。|Pro Gmail-Konto kannst du in jedem Duell einmal abstimmen. Deine Wahl ist endgültig. Der Server speichert Stimmen und Punktestände in einer Datenbank. Melde dich auf allen Geräten mit demselben Google-Konto an, um deine Stimmen zu sehen. Favoriten bleiben auf diesem Gerät.|Ogni account Gmail ha diritto a un voto per duello. La tua scelta è definitiva. Il server salva i voti e i punteggi in un database. Accedi con lo stesso account Google per vedere i tuoi voti su qualsiasi dispositivo. I preferiti restano su questo dispositivo.
Ton vote a déjà été enregistré pour ce duel.|Ya se ha registrado tu voto en este duelo.|O teu voto neste duelo já foi registado.|この対戦にはすでに投票しています。|你已在这场对决中投过票。|Du hast in diesem Duell bereits abgestimmt.|Hai già votato in questo duello.
Accès privé · Votes de test|Acceso privado · Votos de prueba|Acesso privado · Votos de teste|限定公開・テスト投票|私人访问 · 测试投票|Privater Zugang · Testabstimmung|Accesso privato · Voti di prova
Quitter|Salir|Sair|退出|退出|Verlassen|Esci
Cette session te permet de tester le tournoi sans adresse e-mail. Les votes de test sont séparés du tournoi public. Tes favoris restent dans ton navigateur.|Puedes probar el torneo sin correo electrónico. Los votos de prueba se guardan por separado de los del torneo público. Tus favoritos se guardan en tu navegador.|Podes testar o torneio sem e-mail. Os votos de teste ficam separados do torneio público. Os teus favoritos ficam no navegador.|メールアドレスなしで大会をテストできます。テスト投票は公開大会と分けて保存されます。お気に入りはブラウザーに保存されます。|本次测试无需电子邮箱。测试投票与公开比赛分开存储。收藏保留在浏览器中。|Hier kannst du das Turnier ohne E-Mail-Adresse testen. Teststimmen werden getrennt vom öffentlichen Turnier gespeichert. Deine Favoriten bleiben im Browser.|Puoi provare il torneo senza e-mail. I voti di prova sono separati dal torneo pubblico. I preferiti restano nel browser.
access_required|Tu sesión privada ha caducado.|A sessão privada expirou.|セッションの有効期限が切れました。|私人会话已过期。|Deine private Sitzung ist abgelaufen.|La sessione privata è scaduta.
preview_conflict|Se acaba de guardar otro cambio. Actualiza la página y vuelve a intentarlo.|Foi guardada outra alteração. Atualiza a página e tenta novamente.|別の変更が保存されました。ページを更新して再試行してください。|刚刚保存了另一项更改。请刷新后重试。|Eine andere Änderung wurde gespeichert. Lade die Seite neu und versuche es erneut.|È stata salvata un’altra modifica. Aggiorna la pagina e riprova.
preview_unavailable|Los datos de prueba no están disponibles temporalmente. Inténtalo más tarde.|Os dados de teste estão temporariamente indisponíveis. Tenta novamente mais tarde.|テストデータを一時的に利用できません。しばらくしてからお試しください。|测试数据暂时不可用，请稍后重试。|Die Testdaten sind vorübergehend nicht verfügbar. Versuche es später erneut.|I dati di prova sono temporaneamente indisponibili. Riprova più tardi.
`;

export const translations = Object.fromEntries(
  ['es', 'pt', 'ja', 'zh', 'de', 'it'].map((locale, index) => [
    locale,
    new Map(rows.trim().split('\n').map(row => {
      const columns = row.split('|');
      return [columns[0], columns[index + 1]];
    }))
  ])
);
