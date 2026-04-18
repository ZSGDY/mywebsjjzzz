document.addEventListener('DOMContentLoaded', () => {
    // ---- 1. FULL PAGE SCROLL LOGIC ----
    let currentSection = 0;
    const sections = document.querySelectorAll('.section');
    const totalSections = sections.length;
    let isScrolling = false;
    let sequenceLog = [];
    
    // Elements to update
    const wrapper = document.getElementById('fullpage-wrapper');
    const dots = document.querySelectorAll('.dot');
    const navBtns = document.querySelectorAll('.nav-btn');
    const adminTrigger = document.getElementById('admin-trigger');

    function checkAdminSequence() {
        // We log 1-indexed section mapping (1, 3, 1) -> which means indices (0, 2, 0)
        // Let's store 1-based logic naturally
        sequenceLog.push(currentSection + 1);
        if (sequenceLog.length > 3) {
            sequenceLog.shift(); // keep last 3
        }
        
        // Wait! The prompt says "1번 페이지 3번 페이지 1번 페이지"
        // In user's view: Home=1, Skills=2, Exp=3, Board=4
        if (sequenceLog.join(',') === '1,3,1') {
            adminTrigger.classList.remove('hidden');
        } else {
            // "로그인을 하지 않고 다른 페이지를 가면 관리자 설정이 사라져"
            if(!isAdminLogged) {
                adminTrigger.classList.add('hidden');
                document.getElementById('admin-modal').classList.add('hidden');
            }
        }
    }

    window.moveToSection = function(index) {
        if (isScrolling || index < 0 || index >= totalSections) return;
        
        isScrolling = true;
        currentSection = index;
        
        // Transform CSS wrapper
        wrapper.style.transform = `translateY(-${index * 100}vh)`;
        
        // Update Side Dots and Top Nav
        dots.forEach((d, i) => d.classList.toggle('active', i === index));
        navBtns.forEach((n, i) => n.classList.toggle('active', i === index));
        
        checkAdminSequence();
        
        // Allow scroll again after transition duration (800ms)
        setTimeout(() => {
            isScrolling = false;
        }, 800);
    }

    // Capture Wheel Events
    window.addEventListener('wheel', (e) => {
        // If the user's cursor is hovered inside a scrollable div (like the board list), prevent fullpage scroll.
        if (e.target.closest('.board-list-wrapper')) {
            const listEl = e.target.closest('.board-list-wrapper');
            // Allow default div scrolling if it has overflow
            if (listEl.scrollHeight > listEl.clientHeight) return; 
        }

        if (e.deltaY > 0) {
            moveToSection(currentSection + 1);
        } else {
            moveToSection(currentSection - 1);
        }
    }, { passive: false });

    // Capture Nav and Dot clicks
    dots.forEach(dot => {
        dot.addEventListener('click', (e) => {
            moveToSection(parseInt(e.target.dataset.index));
        });
    });
    navBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            moveToSection(parseInt(e.target.dataset.index));
        });
    });

    // ---- 2. FREE BOARD LOGIC ----
    const STORAGE_KEY = 'sk_portfolio_board';
    let isAdminLogged = false;
    let selectedPostIdForDeletion = null;
    
    const boardForm = document.getElementById('free-board-form');
    const boardListEl = document.getElementById('board-list');

    function loadBoard() {
        const dataStr = localStorage.getItem(STORAGE_KEY);
        let posts = dataStr ? JSON.parse(dataStr) : [];
        renderBoard(posts);
    }

    function savePost(post) {
        const dataStr = localStorage.getItem(STORAGE_KEY);
        let posts = dataStr ? JSON.parse(dataStr) : [];
        posts.unshift(post); // default put at top
        localStorage.setItem(STORAGE_KEY, JSON.stringify(posts));
        loadBoard();
    }

    function renderBoard(posts) {
        boardListEl.innerHTML = '';
        if(posts.length === 0) {
            boardListEl.innerHTML = '<p style="color:#666; text-align:center; padding: 20px;">첫 게시물의 주인공이 되어주세요.</p>';
            return;
        }

        posts.forEach(post => {
            const {id, name, phone, emailFull, gender, content, date} = post;
            
            // Masking Logic
            let displayEmail = '';
            let displayPhone = '';
            let displayName = '';

            if (isAdminLogged) {
                // Admin sees all
                displayName = name;
                displayEmail = ` | ${emailFull}`;
                displayPhone = ` | ${phone}`;
            } else {
                // Public masking: "이름은 앞 글자만 보여" -> ex) 석**
                displayName = name.charAt(0) + '*'.repeat(Math.max(name.length-1, 1));
                // phone, email is completely hidden
            }

            const itemHTML = `
                <div class="board-item">
                    <div class="board-item-header">
                        <div>
                            <strong>${displayName}</strong> 
                            <span class="board-meta" style="margin-left:8px;">(${gender}) ${displayPhone} ${displayEmail}</span>
                        </div>
                        <div style="display:flex; gap:15px; align-items:center;">
                            <span class="board-meta">${new Date(date).toLocaleString()}</span>
                            <span class="delete-icon" data-id="${id}" title="글 삭제">🗑️</span>
                        </div>
                    </div>
                    <div class="board-content">${content.replace(/\n/g, '<br>')}</div>
                </div>
            `;
            boardListEl.insertAdjacentHTML('beforeend', itemHTML);
        });

        // Add delete listeners
        document.querySelectorAll('.delete-icon').forEach(icon => {
            icon.addEventListener('click', (e) => {
                selectedPostIdForDeletion = e.target.dataset.id;
                document.getElementById('password-modal').classList.remove('hidden');
                document.getElementById('delete-pw').value = '';
            });
        });
    }

    // Submit handler
    boardForm.addEventListener('submit', (e) => {
        e.preventDefault();
        
        // Collect Data
        const name = document.getElementById('fb-name').value;
        const gender = document.querySelector('input[name="gender"]:checked').value;
        const phone = document.getElementById('fb-phone').value;
        const emailId = document.getElementById('fb-email-id').value;
        const emailDomain = document.getElementById('fb-email-domain').value;
        const content = document.getElementById('fb-content').value;
        const password = document.getElementById('fb-password').value;

        // Validation - though HTML5 pattern does mostly this
        if(!/^010\d{8}$/.test(phone)) {
            alert('전화번호 형식이 올바르지 않습니다.');
            return;
        }

        const newPost = {
            id: Date.now().toString(),
            name,
            gender,
            phone,
            emailFull: `${emailId}@${emailDomain}`,
            content,
            password,
            date: new Date().toISOString()
        };

        savePost(newPost);
        boardForm.reset();
        alert('글이 성공적으로 등록되었습니다.');
    });

    // Delete Modal Actions
    document.getElementById('cancel-delete-btn').addEventListener('click', () => {
        document.getElementById('password-modal').classList.add('hidden');
        selectedPostIdForDeletion = null;
    });

    document.getElementById('confirm-delete-btn').addEventListener('click', () => {
        const typedPw = document.getElementById('delete-pw').value;
        const dataStr = localStorage.getItem(STORAGE_KEY);
        let posts = dataStr ? JSON.parse(dataStr) : [];
        
        const targetPostIndex = posts.findIndex(p => p.id === selectedPostIdForDeletion);
        if(targetPostIndex === -1) return;

        if (posts[targetPostIndex].password === typedPw || (isAdminLogged && typedPw==='1004')) {
            // Delete post
            posts.splice(targetPostIndex, 1);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(posts));
            document.getElementById('password-modal').classList.add('hidden');
            selectedPostIdForDeletion = null;
            loadBoard();
            alert('삭제되었습니다.');
        } else {
            alert('비밀번호가 일치하지 않습니다.');
        }
    });

    // ---- 3. ADMIN / EASTER EGG LOGIC ----
    adminTrigger.addEventListener('click', () => {
        document.getElementById('admin-modal').classList.remove('hidden');
        document.getElementById('admin-id').value = '';
        document.getElementById('admin-pw').value = '';
    });

    document.getElementById('admin-close-btn').addEventListener('click', () => {
        document.getElementById('admin-modal').classList.add('hidden');
    });

    document.getElementById('admin-login-btn').addEventListener('click', () => {
        const id = document.getElementById('admin-id').value;
        const pw = document.getElementById('admin-pw').value;

        if (id === 'seok06@dongyang.ac.kr' && pw === '1004') {
            isAdminLogged = true;
            document.getElementById('admin-modal').classList.add('hidden');
            document.getElementById('admin-badge').classList.remove('hidden');
            alert('관리자로 로그인되었습니다. 개인정보 마스킹이 해제됩니다.');
            loadBoard(); // re-render with admin privileges
        } else {
            alert('인증 정보가 일치하지 않습니다.');
        }
    });

    // Init Board
    loadBoard();
});
