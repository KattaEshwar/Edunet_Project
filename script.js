// Smart Study Planner JavaScript
class StudyPlanner {
    constructor() {
        this.tasks = this.loadFromStorage('tasks') || [];
        this.goals = this.loadFromStorage('goals') || [];
        this.currentTab = 'dashboard';
        this.currentMonth = new Date().getMonth();
        this.currentYear = new Date().getFullYear();
        this.editingTaskId = null;
        this.editingGoalId = null;
        
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.updateStats();
        this.renderDashboard();
        this.renderTasks();
        this.renderGoals();
        this.renderCalendar();
        this.checkReminders();
        
        // Check reminders every minute
        setInterval(() => this.checkReminders(), 60000);
    }

    setupEventListeners() {
        // Tab navigation
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.switchTab(e.target.dataset.tab);
            });
        });

        // Task modal events
        document.getElementById('addTaskBtn').addEventListener('click', () => this.openTaskModal());
        document.getElementById('closeTaskModal').addEventListener('click', () => this.closeTaskModal());
        document.getElementById('cancelTask').addEventListener('click', () => this.closeTaskModal());
        document.getElementById('taskForm').addEventListener('submit', (e) => this.handleTaskSubmit(e));

        // Goal modal events
        document.getElementById('addGoalBtn').addEventListener('click', () => this.openGoalModal());
        document.getElementById('closeGoalModal').addEventListener('click', () => this.closeGoalModal());
        document.getElementById('cancelGoal').addEventListener('click', () => this.closeGoalModal());
        document.getElementById('goalForm').addEventListener('submit', (e) => this.handleGoalSubmit(e));

        // Task filters
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                this.renderTasks(e.target.dataset.filter);
            });
        });

        // Calendar navigation
        document.getElementById('prevMonth').addEventListener('click', () => this.navigateMonth(-1));
        document.getElementById('nextMonth').addEventListener('click', () => this.navigateMonth(1));

        // Close modals on backdrop click
        document.querySelectorAll('.modal').forEach(modal => {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) {
                    modal.classList.remove('active');
                }
            });
        });
    }

    // Tab Management
    switchTab(tabName) {
        document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));
        
        document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');
        document.getElementById(tabName).classList.add('active');
        
        this.currentTab = tabName;
        
        if (tabName === 'calendar') {
            this.renderCalendar();
        }
    }

    // Local Storage Management
    saveToStorage(key, data) {
        localStorage.setItem(key, JSON.stringify(data));
    }

    loadFromStorage(key) {
        const data = localStorage.getItem(key);
        return data ? JSON.parse(data) : null;
    }

    // Task Management
    openTaskModal(taskId = null) {
        this.editingTaskId = taskId;
        const modal = document.getElementById('taskModal');
        const form = document.getElementById('taskForm');
        const title = document.getElementById('taskModalTitle');
        
        if (taskId) {
            const task = this.tasks.find(t => t.id === taskId);
            title.textContent = 'Edit Task';
            this.populateTaskForm(task);
        } else {
            title.textContent = 'Add New Task';
            form.reset();
            // Set default due date to today
            document.getElementById('taskDueDate').value = new Date().toISOString().split('T')[0];
        }
        
        modal.classList.add('active');
    }

    closeTaskModal() {
        document.getElementById('taskModal').classList.remove('active');
        this.editingTaskId = null;
    }

    populateTaskForm(task) {
        document.getElementById('taskTitle').value = task.title;
        document.getElementById('taskDescription').value = task.description || '';
        document.getElementById('taskSubject').value = task.subject;
        document.getElementById('taskPriority').value = task.priority;
        document.getElementById('taskDueDate').value = task.dueDate;
        document.getElementById('taskDuration').value = task.duration;
    }

    handleTaskSubmit(e) {
        e.preventDefault();
        
        const formData = new FormData(e.target);
        const task = {
            id: this.editingTaskId || this.generateId(),
            title: document.getElementById('taskTitle').value,
            description: document.getElementById('taskDescription').value,
            subject: document.getElementById('taskSubject').value,
            priority: document.getElementById('taskPriority').value,
            dueDate: document.getElementById('taskDueDate').value,
            duration: parseFloat(document.getElementById('taskDuration').value),
            status: this.editingTaskId ? this.tasks.find(t => t.id === this.editingTaskId).status : 'pending',
            createdAt: this.editingTaskId ? this.tasks.find(t => t.id === this.editingTaskId).createdAt : new Date().toISOString(),
            completedAt: null
        };

        if (this.editingTaskId) {
            const index = this.tasks.findIndex(t => t.id === this.editingTaskId);
            this.tasks[index] = task;
            this.showNotification('Task updated successfully!', 'success');
        } else {
            this.tasks.push(task);
            this.showNotification('Task added successfully!', 'success');
        }

        this.saveToStorage('tasks', this.tasks);
        this.updateStats();
        this.renderTasks();
        this.renderDashboard();
        this.renderCalendar();
        this.closeTaskModal();
    }

    deleteTask(taskId) {
        if (confirm('Are you sure you want to delete this task?')) {
            this.tasks = this.tasks.filter(t => t.id !== taskId);
            this.saveToStorage('tasks', this.tasks);
            this.updateStats();
            this.renderTasks();
            this.renderDashboard();
            this.renderCalendar();
            this.showNotification('Task deleted successfully!', 'success');
        }
    }

    toggleTaskStatus(taskId) {
        const task = this.tasks.find(t => t.id === taskId);
        if (task) {
            if (task.status === 'completed') {
                task.status = 'pending';
                task.completedAt = null;
            } else if (task.status === 'pending') {
                task.status = 'in-progress';
            } else {
                task.status = 'completed';
                task.completedAt = new Date().toISOString();
            }
            
            this.saveToStorage('tasks', this.tasks);
            this.updateStats();
            this.renderTasks();
            this.renderDashboard();
            this.showNotification('Task status updated!', 'success');
        }
    }

    renderTasks(filter = 'all') {
        const taskList = document.getElementById('taskList');
        let filteredTasks = this.tasks;

        if (filter !== 'all') {
            filteredTasks = this.tasks.filter(task => task.status === filter);
        }

        if (filteredTasks.length === 0) {
            taskList.innerHTML = '<p class="no-items">No tasks found.</p>';
            return;
        }

        taskList.innerHTML = filteredTasks.map(task => this.createTaskHTML(task)).join('');
    }

    createTaskHTML(task) {
        const dueDate = new Date(task.dueDate);
        const isOverdue = dueDate < new Date() && task.status !== 'completed';
        const dueDateText = this.formatDate(dueDate);

        return `
            <div class="task-item priority-${task.priority} status-${task.status}" data-task-id="${task.id}">
                <div class="task-header-row">
                    <div>
                        <div class="task-title">${task.title}</div>
                        <span class="task-subject">${task.subject}</span>
                    </div>
                </div>
                ${task.description ? `<div class="task-description">${task.description}</div>` : ''}
                <div class="task-meta">
                    <div class="task-info">
                        <span><i class="fas fa-calendar"></i> ${dueDateText}</span>
                        <span><i class="fas fa-clock"></i> ${task.duration}h</span>
                        <span><i class="fas fa-flag"></i> ${task.priority}</span>
                        <span class="${isOverdue ? 'text-danger' : ''}">
                            <i class="fas fa-circle"></i> ${task.status.replace('-', ' ')}
                        </span>
                    </div>
                    <div class="task-actions">
                        <button class="btn btn-secondary" onclick="studyPlanner.toggleTaskStatus('${task.id}')">
                            <i class="fas fa-${task.status === 'completed' ? 'undo' : 'check'}"></i>
                        </button>
                        <button class="btn btn-secondary" onclick="studyPlanner.openTaskModal('${task.id}')">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="btn btn-danger" onclick="studyPlanner.deleteTask('${task.id}')">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </div>
            </div>
        `;
    }

    // Goal Management
    openGoalModal(goalId = null) {
        this.editingGoalId = goalId;
        const modal = document.getElementById('goalModal');
        const form = document.getElementById('goalForm');
        const title = document.getElementById('goalModalTitle');
        
        if (goalId) {
            const goal = this.goals.find(g => g.id === goalId);
            title.textContent = 'Edit Goal';
            this.populateGoalForm(goal);
        } else {
            title.textContent = 'Add New Goal';
            form.reset();
            document.getElementById('goalDeadline').value = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
        }
        
        modal.classList.add('active');
    }

    closeGoalModal() {
        document.getElementById('goalModal').classList.remove('active');
        this.editingGoalId = null;
    }

    populateGoalForm(goal) {
        document.getElementById('goalTitle').value = goal.title;
        document.getElementById('goalDescription').value = goal.description || '';
        document.getElementById('goalTarget').value = goal.target;
        document.getElementById('goalUnit').value = goal.unit;
        document.getElementById('goalDeadline').value = goal.deadline;
    }

    handleGoalSubmit(e) {
        e.preventDefault();
        
        const goal = {
            id: this.editingGoalId || this.generateId(),
            title: document.getElementById('goalTitle').value,
            description: document.getElementById('goalDescription').value,
            target: parseInt(document.getElementById('goalTarget').value),
            unit: document.getElementById('goalUnit').value,
            deadline: document.getElementById('goalDeadline').value,
            progress: this.editingGoalId ? this.goals.find(g => g.id === this.editingGoalId).progress : 0,
            createdAt: this.editingGoalId ? this.goals.find(g => g.id === this.editingGoalId).createdAt : new Date().toISOString()
        };

        if (this.editingGoalId) {
            const index = this.goals.findIndex(g => g.id === this.editingGoalId);
            this.goals[index] = goal;
            this.showNotification('Goal updated successfully!', 'success');
        } else {
            this.goals.push(goal);
            this.showNotification('Goal added successfully!', 'success');
        }

        this.saveToStorage('goals', this.goals);
        this.renderGoals();
        this.closeGoalModal();
    }

    deleteGoal(goalId) {
        if (confirm('Are you sure you want to delete this goal?')) {
            this.goals = this.goals.filter(g => g.id !== goalId);
            this.saveToStorage('goals', this.goals);
            this.renderGoals();
            this.showNotification('Goal deleted successfully!', 'success');
        }
    }

    updateGoalProgress(goalId, progress) {
        const goal = this.goals.find(g => g.id === goalId);
        if (goal) {
            goal.progress = Math.min(progress, goal.target);
            this.saveToStorage('goals', this.goals);
            this.renderGoals();
            this.showNotification('Goal progress updated!', 'success');
        }
    }

    renderGoals() {
        const goalList = document.getElementById('goalList');
        
        if (this.goals.length === 0) {
            goalList.innerHTML = '<p class="no-items">No goals set yet. Create your first study goal!</p>';
            return;
        }

        goalList.innerHTML = this.goals.map(goal => this.createGoalHTML(goal)).join('');
    }

    createGoalHTML(goal) {
        const progressPercent = Math.round((goal.progress / goal.target) * 100);
        const deadline = new Date(goal.deadline);
        const isOverdue = deadline < new Date() && progressPercent < 100;
        const deadlineText = this.formatDate(deadline);

        return `
            <div class="goal-item" data-goal-id="${goal.id}">
                <div class="task-header-row">
                    <div>
                        <div class="task-title">${goal.title}</div>
                    </div>
                </div>
                ${goal.description ? `<div class="task-description">${goal.description}</div>` : ''}
                <div class="goal-progress">
                    <div class="progress-bar">
                        <div class="progress-fill" style="width: ${progressPercent}%"></div>
                    </div>
                    <div class="progress-text">
                        ${goal.progress} / ${goal.target} ${goal.unit} (${progressPercent}%)
                    </div>
                </div>
                <div class="task-meta">
                    <div class="task-info">
                        <span class="${isOverdue ? 'text-danger' : ''}">
                            <i class="fas fa-calendar"></i> ${deadlineText}
                        </span>
                        <span><i class="fas fa-target"></i> ${goal.target} ${goal.unit}</span>
                    </div>
                    <div class="task-actions">
                        <button class="btn btn-success" onclick="studyPlanner.promptGoalProgress('${goal.id}')">
                            <i class="fas fa-plus"></i> Update
                        </button>
                        <button class="btn btn-secondary" onclick="studyPlanner.openGoalModal('${goal.id}')">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="btn btn-danger" onclick="studyPlanner.deleteGoal('${goal.id}')">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </div>
            </div>
        `;
    }

    promptGoalProgress(goalId) {
        const goal = this.goals.find(g => g.id === goalId);
        if (goal) {
            const newProgress = prompt(`Update progress for "${goal.title}"\nCurrent: ${goal.progress}/${goal.target} ${goal.unit}\nEnter new progress:`, goal.progress);
            if (newProgress !== null && !isNaN(newProgress)) {
                this.updateGoalProgress(goalId, parseInt(newProgress));
            }
        }
    }

    // Dashboard Management
    renderDashboard() {
        this.renderTodaySchedule();
        this.renderUpcomingDeadlines();
        this.renderProgressChart();
        this.renderStudyStreak();
    }

    renderTodaySchedule() {
        const today = new Date().toISOString().split('T')[0];
        const todayTasks = this.tasks.filter(task => task.dueDate === today);
        const container = document.getElementById('todaySchedule');

        if (todayTasks.length === 0) {
            container.innerHTML = '<p class="no-items">No tasks scheduled for today</p>';
            return;
        }

        container.innerHTML = todayTasks.map(task => `
            <div class="schedule-item">
                <span class="task-title">${task.title}</span>
                <span class="task-subject">${task.subject}</span>
                <span class="task-duration">${task.duration}h</span>
            </div>
        `).join('');
    }

    renderUpcomingDeadlines() {
        const now = new Date();
        const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
        
        const upcomingTasks = this.tasks
            .filter(task => {
                const dueDate = new Date(task.dueDate);
                return dueDate >= now && dueDate <= nextWeek && task.status !== 'completed';
            })
            .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
            .slice(0, 5);

        const container = document.getElementById('upcomingDeadlines');

        if (upcomingTasks.length === 0) {
            container.innerHTML = '<p class="no-items">No upcoming deadlines</p>';
            return;
        }

        container.innerHTML = upcomingTasks.map(task => {
            const dueDate = new Date(task.dueDate);
            const daysUntil = Math.ceil((dueDate - now) / (1000 * 60 * 60 * 24));
            return `
                <div class="deadline-item">
                    <span class="task-title">${task.title}</span>
                    <span class="deadline-date">${daysUntil === 0 ? 'Today' : `${daysUntil} days`}</span>
                </div>
            `;
        }).join('');
    }

    renderProgressChart() {
        const completedTasks = this.tasks.filter(task => task.status === 'completed').length;
        const totalTasks = this.tasks.length;
        const percentage = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

        const circle = document.getElementById('progressCircle');
        const percentageText = document.getElementById('circlePercentage');

        circle.style.strokeDasharray = `${percentage}, 100`;
        percentageText.textContent = `${percentage}%`;
    }

    renderStudyStreak() {
        const streak = this.calculateStudyStreak();
        document.getElementById('studyStreak').textContent = streak;
    }

    calculateStudyStreak() {
        const completedTasks = this.tasks
            .filter(task => task.status === 'completed' && task.completedAt)
            .sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt));

        if (completedTasks.length === 0) return 0;

        let streak = 0;
        let currentDate = new Date();
        currentDate.setHours(0, 0, 0, 0);

        for (let i = 0; i < completedTasks.length; i++) {
            const taskDate = new Date(completedTasks[i].completedAt);
            taskDate.setHours(0, 0, 0, 0);

            if (taskDate.getTime() === currentDate.getTime()) {
                streak++;
                currentDate.setDate(currentDate.getDate() - 1);
            } else if (taskDate.getTime() < currentDate.getTime()) {
                break;
            }
        }

        return streak;
    }

    // Calendar Management
    renderCalendar() {
        const calendarGrid = document.getElementById('calendarGrid');
        const currentMonthSpan = document.getElementById('currentMonth');
        
        const monthNames = [
            'January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December'
        ];
        
        currentMonthSpan.textContent = `${monthNames[this.currentMonth]} ${this.currentYear}`;
        
        const firstDay = new Date(this.currentYear, this.currentMonth, 1);
        const lastDay = new Date(this.currentYear, this.currentMonth + 1, 0);
        const startDate = new Date(firstDay);
        startDate.setDate(startDate.getDate() - firstDay.getDay());
        
        let calendarHTML = '';
        
        // Header row
        const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        dayNames.forEach(day => {
            calendarHTML += `<div class="calendar-header-cell">${day}</div>`;
        });
        
        // Calendar cells
        for (let i = 0; i < 42; i++) {
            const currentDate = new Date(startDate);
            currentDate.setDate(startDate.getDate() + i);
            
            const isCurrentMonth = currentDate.getMonth() === this.currentMonth;
            const isToday = this.isToday(currentDate);
            const dateString = currentDate.toISOString().split('T')[0];
            const dayTasks = this.tasks.filter(task => task.dueDate === dateString);
            
            let cellClass = 'calendar-cell';
            if (!isCurrentMonth) cellClass += ' other-month';
            if (isToday) cellClass += ' today';
            
            calendarHTML += `
                <div class="${cellClass}">
                    <div class="calendar-date">${currentDate.getDate()}</div>
                    <div class="calendar-tasks">
                        ${dayTasks.slice(0, 3).map(task => 
                            `<div class="calendar-task">${task.title}</div>`
                        ).join('')}
                        ${dayTasks.length > 3 ? `<div class="calendar-task">+${dayTasks.length - 3} more</div>` : ''}
                    </div>
                </div>
            `;
        }
        
        calendarGrid.innerHTML = calendarHTML;
    }

    navigateMonth(direction) {
        this.currentMonth += direction;
        if (this.currentMonth > 11) {
            this.currentMonth = 0;
            this.currentYear++;
        } else if (this.currentMonth < 0) {
            this.currentMonth = 11;
            this.currentYear--;
        }
        this.renderCalendar();
    }

    // Statistics Management
    updateStats() {
        const totalTasks = this.tasks.length;
        const completedTasks = this.tasks.filter(task => task.status === 'completed').length;
        const progressPercent = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

        document.getElementById('totalTasks').textContent = totalTasks;
        document.getElementById('completedTasks').textContent = completedTasks;
        document.getElementById('progressPercent').textContent = `${progressPercent}%`;
    }

    // Reminder System
    checkReminders() {
        const now = new Date();
        const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
        
        // Check for tasks due tomorrow
        const tasksDueTomorrow = this.tasks.filter(task => {
            const dueDate = new Date(task.dueDate);
            return dueDate.toDateString() === tomorrow.toDateString() && 
                   task.status !== 'completed' && 
                   !task.reminderSent;
        });

        tasksDueTomorrow.forEach(task => {
            this.showNotification(`Reminder: "${task.title}" is due tomorrow!`, 'warning');
            task.reminderSent = true;
        });

        // Check for overdue tasks
        const overdueTasks = this.tasks.filter(task => {
            const dueDate = new Date(task.dueDate);
            return dueDate < now && task.status !== 'completed' && !task.overdueNotified;
        });

        overdueTasks.forEach(task => {
            this.showNotification(`"${task.title}" is overdue!`, 'error');
            task.overdueNotified = true;
        });

        if (tasksDueTomorrow.length > 0 || overdueTasks.length > 0) {
            this.saveToStorage('tasks', this.tasks);
        }
    }

    // Utility Functions
    generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    }

    formatDate(date) {
        const options = { 
            year: 'numeric', 
            month: 'short', 
            day: 'numeric' 
        };
        return date.toLocaleDateString('en-US', options);
    }

    isToday(date) {
        const today = new Date();
        return date.toDateString() === today.toDateString();
    }

    showNotification(message, type = 'info') {
        const container = document.getElementById('notificationContainer');
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.textContent = message;
        
        container.appendChild(notification);
        
        setTimeout(() => {
            notification.remove();
        }, 5000);
    }
}

// Initialize the Study Planner when the page loads
document.addEventListener('DOMContentLoaded', () => {
    window.studyPlanner = new StudyPlanner();
});