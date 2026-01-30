const express = require('express');
const mysql = require('mysql2');
const path = require('path');

const app = express();
app.use(express.urlencoded({ extended: true }));

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

const db = mysql.createConnection({
host: 'localhost',
user: 'root',
password:'',
database: 'magasin_db'
});
db.connect(err => {
    if (err) {
        console.error('Erreur de connexion à MySQL:', err);
    } else {
        console.log('Connexion réussie à la base de données magasin_db');
    }
});
app.get('/', (req, res) => {
    res.send('Bienvenue dans l’application Magasin !');
});
app.get('/', (req, res) => {
     db.query('SELECT * FROM produits', (err, results) => {
        if (err) {
            console.error(err);
            return res.status(500).send("Erreur lors de la récupération des produits");
        }
        res.render('index', { produits: results });
    });
});
app.get('/produits', (req, res) => {
    db.query('SELECT * FROM produits', (err, results) => {
        if (err) {
            console.error(err);
            return res.status(500).send("Erreur serveur");
        }
        res.render('index', { produits: results });
    });
});
app.get('/ajouter', (req, res) => {
    res.render('ajouter', { error: null, values: {} });
});
app.post('/produits', (req, res) => {
    const { nom, prix, quantite, categorie } = req.body;
    if (!nom || !prix || !quantite || !categorie) {
        return res.render('ajouter', { error: "Tous les champs sont obligatoires", values: req.body });
    }
    if (prix <= 0) {
        return res.render('ajouter', { error: "Le prix doit être > 0", values: req.body });
    }
    if (quantite < 0) {
        return res.render('ajouter', { error: "La quantité ne peut pas être négative", values: req.body });
    }
    db.query(
        "INSERT INTO produits (nom, prix, quantite, categorie) VALUES (?, ?, ?, ?)",
        [nom, prix, quantite, categorie],
        (err, result) => {
            if (err) { console.error(err);
                return res.status(500).send("Erreur lors de l'insertion");
            }
                res.send(`Produit ajouté avec succès ! ID = ${result.insertId}`);
        }
    );
});
app.get('/modifier/:id', (req, res) => {
    const id = req.params.id;
      db.query("SELECT * FROM produits WHERE id = ?", [id], (err, results) => {
        if (err) return res.status(500).send("Erreur serveur");
        if (results.length === 0) return res.status(404).send("Produit non trouvé");
        res.render('modifier', { produit: results[0], error: null });
    });
});
app.post('/produits/:id/modifier', (req, res) => {
    const id = req.params.id;
    const { nom, prix, quantite, categorie } = req.body;
    if (!nom || !prix || !quantite || !categorie) {
        return res.render('modifier', { produit: { id, nom, prix, quantite, categorie }, error: "Tous les champs sont obligatoires" });
    }
    if (prix <= 0) {
        return res.render('modifier', { produit: { id, nom, prix, quantite, categorie }, error: "Le prix doit être > 0" });
    }
    if (quantite < 0) { return res.render('modifier', { produit: { id, nom, prix, quantite, categorie }, error: "La quantité ne peut pas être négative" });
    }
    db.query(
        "UPDATE produits SET nom=?, prix=?, quantite=?, categorie=? WHERE id=?",
        [nom, prix, quantite, categorie, id],
        (err) => {
            if (err) return res.status(500).send("Erreur lors de la modification");
            res.send(`Produit ID ${id} modifié avec succès`);
        }
    );
});
app.post('/produits/:id/supprimer', (req, res) => {
    const id = req.params.id;
    db.query(
        "SELECT quantite FROM produits WHERE id = ?", [id], (err, results) => {
            if (err) return res.status(500).send("Erreur serveur");
            if (results.length === 0) return res.status(404).send("Produit non trouvé");
            const quantite = results[0].quantite;
            if (quantite > 0) {
                return res.status(400).send("Suppression interdite : le produit a encore du stock.");
            }
            db.query(
                "DELETE FROM produits WHERE id = ?", [id], (err) => {
                    if (err) return res.status(500).send("Erreur lors de la suppression");
                    res.redirect('/');
            });
    });
});
app.get('/recherche', (req, res) => {
    const { categorie, prix_min, prix_max, en_stock } = req.query;
    let sql = "SELECT * FROM produits WHERE 1=1";
    let params = [];
    if (categorie && categorie !== "") {
        sql += " AND categorie = ?";
        params.push(categorie);
    }
    if (prix_min) {
        sql += " AND prix >= ?";
        params.push(prix_min); }
    if (prix_max) {
        sql += " AND prix <= ?";
        params.push(prix_max);
    }
    if (en_stock) {
        sql += " AND quantite > 0";
        }
    db.query(sql, params, (err, results) => {
        if (err) return res.status(500).send("Erreur serveur");
        res.render('recherche', {
            produits: results,
            count: results.length,
            criteres: { categorie, prix_min, prix_max, en_stock }
        });
    });
});
app.get('/stats', (req, res) => {
    const stats = {};

db.query("SELECT COUNT(*) AS total_produits FROM produits", (err, results) => {
    if (err) return res.status(500).send("Erreur serveur");
    stats.total_produits = results[0].total_produits;
    db.query("SELECT SUM(quantite) AS total_articles_en_stock FROM produits", (err, results) => {
        stats.total_articles_en_stock = results[0].total_articles_en_stock;
        db.query("SELECT SUM(prix * quantite) AS valeur_stock_fcfa FROM produits", (err, results) => {
            stats.valeur_stock_fcfa = results[0].valeur_stock_fcfa;
            db.query("SELECT AVG(prix) AS prix_moyen_fcfa FROM produits", (err, results) => {
                stats.prix_moyen_fcfa = Math.round(results[0].prix_moyen_fcfa);
                db.query("SELECT COUNT(*) AS produits_rupture_stock FROM produits WHERE quantite = 0", (err, results) =>{
                    stats.produits_rupture_stock = results[0].produits_rupture_stock;
                    res.render('statistiques', { stats });
                });
            });
        });
    });
});
});

app.listen(3000, () => {
    console.log('Serveur démarré sur http://localhost:3000');
});