
const API_URL = '/api/tasks';

// Получаем элементы HTML
const taskForm = document.getElementById('taskForm');
const taskTitle = document.getElementById('taskTitle');
const taskDescription = document.getElementById('taskDescription');
const taskCategory = document.getElementById('taskCategory');
const taskPriority = document.getElementById('taskPriority');
const taskDueDate = document.getElementById('taskDueDate');

const taskList = document.getElementById('taskList');
const searchInput = document.getElementById('searchInput');
const sortSelect = document.getElementById('sortSelect');

const totalTasksElement = document.getElementById('totalTasks');
const activeTasksElement = document.getElementById('activeTasks');
const completedTasksElement = document.getElementById('completedTasks');
const progressPercentElement = document.getElementById('progressPercent');
const progressBar = document.getElementById('progressBar');
const tasksCount = document.getElementById('tasksCount');

const currentDateElement = document.getElementById('currentDate');

// Храним загруженные задачи
let tasks = [];

// Текущие фильтры
let currentFilter = 'all';
let currentCategory = null;

// ID задачи, которую сейчас редактируем
let editingTaskId = null;

// Получаем сегодняшнюю дату в формате YYYY-MM-DD
function getTodayString() {
    const today = new Date();

    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
}

// Показываем сегодняшнюю дату
function showCurrentDate() {
    const today = new Date();

    currentDateElement.textContent = today.toLocaleDateString('ru-RU', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
    });
}

// Загружаем задачи с сервера
async function loadTasks() {
    try {
        const response = await fetch(API_URL);

        if (!response.ok) {
            throw new Error('Не удалось загрузить задачи');
        }

        tasks = await response.json();

        renderTasks();

    } catch (error) {
        console.error('Ошибка загрузки:', error);

        taskList.innerHTML = `
            <div class="loading-message">
                Не удалось загрузить задачи. Проверь сервер.
            </div>
        `;
    }
}

// Отображаем задачи
function renderTasks() {
    let filteredTasks = [...tasks];

    // Фильтр по статусу
    if (currentFilter === 'active') {
        filteredTasks = filteredTasks.filter(task =>
            Number(task.completed) === 0 || task.completed === false
        );
    }

    if (currentFilter === 'completed') {
        filteredTasks = filteredTasks.filter(task =>
            Number(task.completed) === 1 || task.completed === true
        );
    }

    // Фильтр по категории
    if (currentCategory) {
        filteredTasks = filteredTasks.filter(
            task => task.category === currentCategory
        );
    }

    // Поиск по названию и описанию
    const searchText = searchInput.value.trim().toLowerCase();

    if (searchText) {
        filteredTasks = filteredTasks.filter(task =>
            task.title.toLowerCase().includes(searchText) ||
            (task.description || '').toLowerCase().includes(searchText)
        );
    }

    // Сортировка задач
    const priorityOrder = {
        high: 3,
        medium: 2,
        low: 1
    };

    const sortMode = sortSelect ? sortSelect.value : 'newest';

    filteredTasks.sort((a, b) => {
        // По приоритету: высокий, средний, низкий
        if (sortMode === 'priority') {
            return (priorityOrder[b.priority] || 0) -
                   (priorityOrder[a.priority] || 0);
        }

        // По сроку выполнения: ближайшие даты сверху
        if (sortMode === 'dueDate') {
            const dateA = a.due_date
                ? String(a.due_date).slice(0, 10)
                : '9999-12-31';

            const dateB = b.due_date
                ? String(b.due_date).slice(0, 10)
                : '9999-12-31';

            return dateA.localeCompare(dateB);
        }

        // Сначала новые: по дате создания, затем по ID
        const createdA = a.created_at
            ? new Date(a.created_at).getTime()
            : 0;

        const createdB = b.created_at
            ? new Date(b.created_at).getTime()
            : 0;

        if (createdA !== createdB) {
            return createdB - createdA;
        }

        return Number(b.id) - Number(a.id);
    });

    // Если задач нет
    if (filteredTasks.length === 0) {
        taskList.innerHTML = `
            <div class="loading-message">
                Задачи не найдены.
            </div>
        `;
    } else {
        taskList.innerHTML = filteredTasks.map(task => {
            const priorityNames = {
                low: 'Низкий',
                medium: 'Средний',
                high: 'Высокий'
            };

            const isCompleted =
                Number(task.completed) === 1 || task.completed === true;

            // Проверяем, просрочена ли задача
            const dueDateString = task.due_date
                ? String(task.due_date).slice(0, 10)
                : null;

            const isOverdue =
                !isCompleted &&
                dueDateString !== null &&
                dueDateString < getTodayString();

            return `
                <article class="task-item ${isCompleted ? 'completed' : ''} ${isOverdue ? 'overdue' : ''}">
                    <div class="task-checkbox">
                        <input
                            type="checkbox"
                            ${isCompleted ? 'checked' : ''}
                            onchange="toggleTask(${task.id}, this.checked)"
                        >
                    </div>

                    <div class="task-info">
                        <h3>${escapeHTML(task.title)}</h3>

                        ${task.description ? `
                            <p>${escapeHTML(task.description)}</p>
                        ` : ''}

                        <div class="task-meta">
                            <span class="task-category">
                                ${escapeHTML(task.category || 'Личное')}
                            </span>

                            <span class="priority priority-${task.priority}">
                                ${priorityNames[task.priority] || 'Средний'}
                            </span>

                            ${task.due_date ? `
                                <span class="task-date">
                                    Срок: ${formatDate(task.due_date)}
                                </span>
                            ` : ''}

                            ${isOverdue ? `
                                <span class="overdue-label">
                                    Просрочена
                                </span>
                            ` : ''}
                        </div>
                    </div>

                    <div class="task-actions">
                        <button
                            class="edit-task-button"
                            onclick="editTask(${task.id})"
                            title="Изменить задачу"
                        >
                            Изменить
                        </button>

                        <button
                            class="delete-task-button"
                            onclick="deleteTask(${task.id})"
                            title="Удалить задачу"
                        >
                            Удалить
                        </button>
                    </div>
                </article>
            `;
        }).join('');
    }

    // Передаём количество найденных задач
    updateStatistics(filteredTasks.length);
}

// Защита от вставки HTML через название задачи
function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => {
        const entities = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#039;'
        };

        return entities[character];
    });
}

// Преобразуем дату в привычный формат
function formatDate(date) {
    const parts = String(date).slice(0, 10).split('-');

    if (parts.length !== 3) {
        return date;
    }

    return `${parts[2]}.${parts[1]}.${parts[0]}`;
}

// Обновляем статистику
function updateStatistics(visibleCount) {
    const total = tasks.length;

    const completed = tasks.filter(task =>
        Number(task.completed) === 1 || task.completed === true
    ).length;

    const active = total - completed;

    const progress = total > 0
        ? Math.round((completed / total) * 100)
        : 0;

    totalTasksElement.textContent = total;
    activeTasksElement.textContent = active;
    completedTasksElement.textContent = completed;

    progressPercentElement.textContent = `${progress}%`;
    progressBar.style.width = `${progress}%`;

    tasksCount.textContent = `Показано задач: ${visibleCount} из ${total}`;
}

// Сбрасываем режим редактирования
function cancelEditing() {
    editingTaskId = null;

    taskForm.reset();

    const submitButton = taskForm.querySelector('button[type="submit"]');
    submitButton.textContent = '+ Добавить задачу';

    const cancelButton = document.getElementById('cancelEditButton');

    if (cancelButton) {
        cancelButton.remove();
    }

    const formTitle = document.querySelector('.task-form-card h2');

    if (formTitle) {
        formTitle.textContent = 'Новая задача';
    }
}

// Редактирование задачи
function editTask(id) {
    const task = tasks.find(item => Number(item.id) === Number(id));

    if (!task) {
        alert('Задача не найдена');
        return;
    }

    editingTaskId = task.id;

    // Заполняем форму данными выбранной задачи
    taskTitle.value = task.title;
    taskDescription.value = task.description || '';
    taskCategory.value = task.category || 'Личное';
    taskPriority.value = task.priority || 'medium';
    taskDueDate.value = task.due_date
        ? String(task.due_date).slice(0, 10)
        : '';

    // Меняем заголовок формы
    const formTitle = document.querySelector('.task-form-card h2');

    if (formTitle) {
        formTitle.textContent = 'Редактирование задачи';
    }

    // Меняем текст кнопки
    const submitButton = taskForm.querySelector('button[type="submit"]');
    submitButton.textContent = 'Сохранить изменения';

    // Добавляем кнопку отмены, если её ещё нет
    let cancelButton = document.getElementById('cancelEditButton');

    if (!cancelButton) {
        cancelButton = document.createElement('button');
        cancelButton.type = 'button';
        cancelButton.id = 'cancelEditButton';
        cancelButton.className = 'cancel-edit-button';
        cancelButton.textContent = 'Отмена';

        cancelButton.addEventListener('click', cancelEditing);

        submitButton.insertAdjacentElement('afterend', cancelButton);
    }

    // Прокручиваем страницу к форме
    document.querySelector('.task-form-card').scrollIntoView({
        behavior: 'smooth',
        block: 'start'
    });

    taskTitle.focus();
}

// Добавление или сохранение изменений задачи
taskForm.addEventListener('submit', async function(event) {
    event.preventDefault();

    const title = taskTitle.value.trim();

    if (!title) {
        alert('Введите название задачи');
        return;
    }

    const taskData = {
        title: title,
        description: taskDescription.value.trim(),
        category: taskCategory.value,
        priority: taskPriority.value,
        due_date: taskDueDate.value || null
    };

    try {
        const isEditing = editingTaskId !== null;

        const response = await fetch(
            isEditing ? `${API_URL}/${editingTaskId}` : API_URL,
            {
                method: isEditing ? 'PUT' : 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(taskData)
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(
                result.error || 'Не удалось сохранить задачу'
            );
        }

        // Сбрасываем форму и режим редактирования
        cancelEditing();

        // После сохранения показываем все задачи
        currentFilter = 'all';
        currentCategory = null;
        searchInput.value = '';

        document.querySelectorAll('.nav-item').forEach(button => {
            button.classList.remove('active');
        });

        document.querySelector('[data-filter="all"]').classList.add('active');

        await loadTasks();

    } catch (error) {
        console.error('Ошибка сохранения:', error);
        alert(error.message);
    }
});

// Отметка задачи как выполненной
async function toggleTask(id, completed) {
    try {
        const response = await fetch(`${API_URL}/${id}`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ completed })
        });

        if (!response.ok) {
            throw new Error('Не удалось изменить задачу');
        }

        await loadTasks();

    } catch (error) {
        console.error('Ошибка изменения:', error);
        alert(error.message);
        await loadTasks();
    }
}

// Удаление задачи
async function deleteTask(id) {
    if (!confirm('Ты действительно хочешь удалить эту задачу?')) {
        return;
    }

    try {
        const response = await fetch(`${API_URL}/${id}`, {
            method: 'DELETE'
        });

        if (!response.ok) {
            throw new Error('Не удалось удалить задачу');
        }

        if (Number(editingTaskId) === Number(id)) {
            cancelEditing();
        }

        await loadTasks();

    } catch (error) {
        console.error('Ошибка удаления:', error);
        alert(error.message);
    }
}

// Поиск и сортировка
searchInput.addEventListener('input', renderTasks);

if (sortSelect) {
    sortSelect.addEventListener('change', renderTasks);
}

// Переключение фильтров и категорий
document.querySelectorAll('.nav-item').forEach(button => {
    button.addEventListener('click', function() {
        document.querySelectorAll('.nav-item').forEach(item => {
            item.classList.remove('active');
        });

        this.classList.add('active');

        currentFilter = this.dataset.filter || 'all';
        currentCategory = this.dataset.category || null;

        renderTasks();
    });
});

// Запуск приложения
showCurrentDate();
loadTasks();
