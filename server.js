
const express = require('express');
const mysql = require('mysql2/promise');
require('dotenv').config();

const app = express();

// Настройки сервера
app.use(express.json());
app.use(express.static('public'));

// Подключение к MySQL
const db = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    dateStrings: true
});

// Проверка подключения
app.get('/api/health', async (req, res) => {
    try {
        await db.query('SELECT 1');

        res.json({
            server: 'OK',
            database: 'Connected'
        });
    } catch (error) {
        console.error('Ошибка подключения к MySQL:', error);

        res.status(500).json({
            server: 'OK',
            database: 'Disconnected'
        });
    }
});

// Получение всех задач
app.get('/api/tasks', async (req, res) => {
    try {
        const [tasks] = await db.query(
            'SELECT * FROM tasks ORDER BY created_at DESC'
        );

        res.json(tasks);
    } catch (error) {
        console.error('Ошибка получения задач:', error);

        res.status(500).json({
            error: 'Не удалось получить задачи'
        });
    }
});

// Добавление задачи
app.post('/api/tasks', async (req, res) => {
    try {
        const {
            title,
            description,
            category,
            priority,
            due_date
        } = req.body;

        if (typeof title !== 'string' || !title.trim()) {
            return res.status(400).json({
                error: 'Название задачи обязательно'
            });
        }

        const allowedPriorities = ['low', 'medium', 'high'];
        const taskPriority = priority || 'medium';

        if (!allowedPriorities.includes(taskPriority)) {
            return res.status(400).json({
                error: 'Некорректный приоритет задачи'
            });
        }

        const [result] = await db.query(
            `INSERT INTO tasks
            (title, description, category, priority, due_date)
            VALUES (?, ?, ?, ?, ?)`,
            [
                title.trim(),
                description || null,
                category || 'Личное',
                taskPriority,
                due_date || null
            ]
        );

        res.status(201).json({
            message: 'Задача успешно создана',
            id: result.insertId
        });
    } catch (error) {
        console.error('Ошибка создания задачи:', error);

        res.status(500).json({
            error: 'Не удалось создать задачу'
        });
    }
});

// Изменение статуса задачи
app.patch('/api/tasks/:id', async (req, res) => {
    try {
        const id = Number(req.params.id);
        const { completed } = req.body;

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                error: 'Некорректный ID задачи'
            });
        }

        if (typeof completed !== 'boolean') {
            return res.status(400).json({
                error: 'Статус должен быть true или false'
            });
        }

        const [result] = await db.query(
            'UPDATE tasks SET completed = ? WHERE id = ?',
            [completed, id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                error: 'Задача не найдена'
            });
        }

        res.json({
            message: 'Статус задачи обновлён'
        });
    } catch (error) {
        console.error('Ошибка изменения задачи:', error);

        res.status(500).json({
            error: 'Не удалось изменить задачу'
        });
    }
});

// Редактирование задачи
app.put('/api/tasks/:id', async (req, res) => {
    try {
        const id = Number(req.params.id);

        const {
            title,
            description,
            category,
            priority,
            due_date
        } = req.body;

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                error: 'Некорректный ID задачи'
            });
        }

        if (typeof title !== 'string' || !title.trim()) {
            return res.status(400).json({
                error: 'Название задачи обязательно'
            });
        }

        const allowedPriorities = ['low', 'medium', 'high'];

        if (!allowedPriorities.includes(priority)) {
            return res.status(400).json({
                error: 'Некорректный приоритет'
            });
        }

        const [result] = await db.query(
            `UPDATE tasks
             SET title = ?,
                 description = ?,
                 category = ?,
                 priority = ?,
                 due_date = ?
             WHERE id = ?`,
            [
                title.trim(),
                description || null,
                category || 'Личное',
                priority,
                due_date || null,
                id
            ]
        );

        if (result.affectedRows === 0) {
            const [existingTasks] = await db.query(
                'SELECT id FROM tasks WHERE id = ?',
                [id]
            );

            if (existingTasks.length === 0) {
                return res.status(404).json({
                    error: 'Задача не найдена'
                });
            }
        }

        res.json({
            message: 'Задача успешно обновлена'
        });
    } catch (error) {
        console.error('Ошибка редактирования задачи:', error);

        res.status(500).json({
            error: 'Не удалось обновить задачу'
        });
    }
});

// Удаление задачи
app.delete('/api/tasks/:id', async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                error: 'Некорректный ID задачи'
            });
        }

        const [result] = await db.query(
            'DELETE FROM tasks WHERE id = ?',
            [id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                error: 'Задача не найдена'
            });
        }

        res.json({
            message: 'Задача удалена'
        });
    } catch (error) {
        console.error('Ошибка удаления задачи:', error);

        res.status(500).json({
            error: 'Не удалось удалить задачу'
        });
    }
});

// Запуск сервера
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`FocusBoard запущен: http://localhost:${PORT}`);
});
