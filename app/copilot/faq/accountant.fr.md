## Comment valider un message ?
Ouvrez « À valider », relisez le message, puis cliquez « Approuver et envoyer ». Pour corriger le texte, modifiez-le puis cliquez « Modifier puis approuver ». Pour refuser, cliquez « Rejeter » et indiquez une raison. Rien n'est envoyé au client sans votre validation.

## Que signifie « À vérifier » ?
Le dossier a besoin d'un comptable : document illisible, modèle local indisponible, ou doute de l'agent. L'agent préfère signaler plutôt que deviner.

## Pourquoi certaines données ne partent jamais dans le cloud ?
Les données sensibles (textes bruts, documents, coordonnées bancaires, notes internes) sont traitées uniquement par le modèle local sur le poste. Le cloud ne reçoit que du texte masqué avec des jetons comme [CLIENT_1], après un contrôle anti-fuite.

## Qu'est-ce qu'une note interne ?
Une note réservée au cabinet, créée quand plusieurs alertes sérieuses touchent un même dossier (par exemple IBAN différent et montant inhabituel). Elle n'est jamais envoyée au client et n'est jamais utilisée pour rédiger les messages.

## Comment vérifier le journal d'audit ?
Ouvrez « Journal d'audit » et cliquez « Vérifier la chaîne ». Chaque entrée est liée à la précédente par une empreinte SHA-256 : toute modification est détectée.

## Que faire si un client envoie une photo floue ?
L'agent marque le document illisible et prépare une relance dans la langue du client. Après votre validation, la relance part ; quand le client renvoie une photo nette, ajoutez-la sur la page du dossier : l'agent revérifie.

## Qu'est-ce que la facturation électronique El Fatoora ?
La facture est émise au format TEIF et transmise via la plateforme TTN, avec un certificat qualifié. La carte « Clients » indique pour chaque client si l'obligation s'applique, ce qui manque, et le nombre de jours avant le 1er janvier 2028.
