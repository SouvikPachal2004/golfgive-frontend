/**
 * Charities Page JavaScript
 * Handles filtering and search functionality
 */

document.addEventListener('DOMContentLoaded', () => {
    initCharityFilters();
    initCharitySearch();
    initScrollAnimations();
});

// =====================================================
// Charity Filters
// =====================================================

function initCharityFilters() {
    const filterTags = document.querySelectorAll('.filter-tag');
    const charityCards = document.querySelectorAll('.charity-card');
    
    filterTags.forEach(tag => {
        tag.addEventListener('click', () => {
            // Update active state
            filterTags.forEach(t => t.classList.remove('active'));
            tag.classList.add('active');
            
            const filter = tag.dataset.filter;
            
            charityCards.forEach(card => {
                if (filter === 'all' || card.dataset.category === filter) {
                    card.style.display = '';
                    card.style.animation = 'fadeIn 0.3s ease';
                } else {
                    card.style.display = 'none';
                }
            });
        });
    });
}

// =====================================================
// Charity Search
// =====================================================

function initCharitySearch() {
    const searchInput = document.getElementById('charitySearch');
    const charityCards = document.querySelectorAll('.charity-card');
    const featuredCharity = document.querySelector('.featured-charity');
    
    if (!searchInput) return;
    
    searchInput.addEventListener('input', debounce(() => {
        const query = searchInput.value.toLowerCase().trim();
        
        charityCards.forEach(card => {
            const title = card.querySelector('h3').textContent.toLowerCase();
            const description = card.querySelector('p').textContent.toLowerCase();
            const category = card.querySelector('.charity-category').textContent.toLowerCase();
            
            if (title.includes(query) || description.includes(query) || category.includes(query)) {
                card.style.display = '';
            } else {
                card.style.display = 'none';
            }
        });
        
        // Also search featured charity
        if (featuredCharity) {
            const featuredTitle = featuredCharity.querySelector('h2').textContent.toLowerCase();
            const featuredDesc = featuredCharity.querySelector('.featured-description').textContent.toLowerCase();
            
            if (query && !featuredTitle.includes(query) && !featuredDesc.includes(query)) {
                featuredCharity.style.display = 'none';
            } else {
                featuredCharity.style.display = '';
            }
        }
    }, 300));
}

// =====================================================
// Utility Functions
// =====================================================

function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

function initScrollAnimations() {
    const animatedElements = document.querySelectorAll('.animate-on-scroll');
    
    if (!animatedElements.length) return;
    
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                observer.unobserve(entry.target);
            }
        });
    }, {
        threshold: 0.1,
        rootMargin: '0px 0px -50px 0px'
    });
    
    animatedElements.forEach(el => observer.observe(el));
}
