//1. Setup and DOM elements
const STORIES_KEY = 'clientStories';
const EXPIRATION_MS = 24 * 60 * 60 * 1000; // 24 hours in milliseconds

//DOM Elements
const uploadBtn = document.getElementById('upload-story-btn');
const fileInput = document.getElementById('file-upload-input');
const storiesListContainer = document.getElementById('stories-list-container');
const storyViewerModal = new bootstrap.Modal(document.getElementById('storyViewerModal'));
const storySlidesContainer = document.getElementById('story-slides-container');
const progressBarContainer = document.getElementById('progress-bar-container');

let storiesData = []; //Array to hold current, non-expired stories
let activeStoryIndex = 0;
let progressTimer = null;

//2. Story Viewer Logic
const VIEW_DURATION_MS = 3000; //3 seconds per story

function openStoryViewer(startIndex) {
    if (storiesData.length === 0)
        return;

    activeStoryIndex = startIndex;
    //Build the slides
    storySlidesContainer.innerHTML = ''; //Clear previous slides
    storiesData.forEach((story) => {
        const slideEl = document.createElement('div');
        slideEl.className = 'story-slide flex-shrink-0 w-100 position-relative';

        slideEl.innerHTML = `
            <img src="${story.base64Image}" alt = "User Story" class="story-image w-100 h-100 object-fit-contain">
            <div class="nav-overlay-left" data-action="prev"></div>
            <div class="nav-overlay-right" data-action="next"></div>
            `;
        storySlidesContainer.appendChild(slideEl);
        });

    //Build the progress bars
    progressBarContainer.innerHTML = ''; //Clear previous bars
    storiesData.forEach(() => {
        const progressWrapper = document.createElement('div');
        progressWrapper.className = 'story-progress bg-secondary mx-1 flex-grow-1 rounded-pill';
        progressWrapper.innerHTML = `
        <div class="story-progress-bar"></div>`
        progressBarContainer.appendChild(progressWrapper);
    });
    //Open the Modal
    storyViewerModal.show();
    //Start displaying stories
   document.getElementById('storyViewerModal').addEventListener('shown.bs.modal', () => {
    showStory(activeStoryIndex, true);
   })
}

function showStory(index, resetAnimation = false) {
    if (index < 0 || index >= storiesData.length) {
        storyViewerModal.hide();
        return;
    }
    activeStoryIndex = index;

    const firstSlide = storySlidesContainer.querySelector('.story-slide');
    if (!firstSlide) {
        console.error('No story slides found!');
        return;
    }

    //Update slide position
    const slideWidth = storySlidesContainer.querySelector('.story-slide').offsetWidth;
    storySlidesContainer.scrollLeft = index * slideWidth;
    //Reset and start progressbar animation
    if (resetAnimation) {
        clearTimeout(progressTimer);
        //Reset all progress bars
        document.querySelectorAll('.story-progress-bar').forEach((bar, i) => {
            bar.style.transition = 'none';
            bar.style.width = i < activeStoryIndex ? '100%' : '0%';
            bar.classList.remove('progress-animate');
        });
        //Target active story progress bar
        const activeBar = document.querySelectorAll('.story-progress-bar')[index];
        activeBar.classList.add('progress-animate');
        //Wait a frame to ensure reset is applied, then start animation
        requestAnimationFrame(() => {
            activeBar.style.transition = `width ${VIEW_DURATION_MS / 1000}s linear`;
            activeBar.style.width = '100%';
            progressTimer = setTimeout(() => {
            showStory(activeStoryIndex + 1, true); //Move to next story
            }, VIEW_DURATION_MS);
        });
        //Set timer to move to next story
        
        }
    }

//3. Local storage Management
function loadStories() {
    const storedStories = localStorage.getItem(STORIES_KEY);
    let allStories = storedStories ? JSON.parse(storedStories) : [];
    //Filter out expired stories
    const nonExpiredStories = allStories.filter(story => {
        return (Date.now() - story.timestamp) < EXPIRATION_MS;
    })

    storiesData = nonExpiredStories;
    saveStories();
    return storiesData;
} 

function saveStories() {
    localStorage.setItem(STORIES_KEY, JSON.stringify(storiesData));
}

function addNewStory(base64Image) {
    const newStory = {
        id: Date.now().toString(),
        base64Image: base64Image,
        timestamp: Date.now()
    };

    storiesData.push(newStory);
    saveStories();
    renderStoryPreviews();

    alert('Story uploaded successfully! It will expire in 24 hours.');
}

//4. File Handling and Base64 Conversion
function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        if (!file.type.startsWith('image/')) {
            PromiseRejectionEvent(new Error('File must be an image!'));
            return;
        }

        const reader = new FileReader();
        reader.onload = () => resolve(reader.result); //Base64 string
        reader.onerror = error => reject(error);
        reader.readAsDataURL(file);
    });
}

//Event listeners for upload
uploadBtn.addEventListener('click', () => {
    fileInput.click();
});

fileInput.addEventListener('change', async (event) => {
    const file = event.target.files[0];
    if (file) {
        try {
            const base64String = await fileToBase64(file);
            addNewStory(base64String);
        } catch (error) {
            console.error('Error uploading file:', error);
            alert('Could not upload the file. Please try again.');
        }
    }
    event.target.value = ''; //Reset input
});

//5. Rendering Story Previews
function renderStoryPreviews() {
    const existingPreviews = storiesListContainer.querySelectorAll('.story-preview:not(#upload-story-btn');
    existingPreviews.forEach(el => el.remove());

    storiesData.forEach((story, index) => {
        const previewEl = document.createElement('div');
        previewEl.className = 'story-preview text-center m-3 flex-shrink-0';
        previewEl.dataset.storyIndex = index;

        previewEl.innerHTML = `
            <div class="story-circle story-unread-ring">
                <img src="${story.base64Image}" alt="Story Preview" class="story-thumb rounded-circle">
            </div>
            <small class="text-truncate d-block">Story ${index + 1}</small>
            `;

            //click listener to open story viewer
            previewEl.addEventListener('click', () => {
                openStoryViewer(index);
            });
            //Insert new preview element after the upload button
            storiesListContainer.appendChild(previewEl);
    });
}

//6.Touch/swipe logic
const SWIPE_THRESHOLD = 50; //Minimum px for swipe

storiesListContainer.addEventListener('mousedown', startDrag);
storiesListContainer.addEventListener('touchstart', startDrag);

function startDrag(event) {
    if (event.type === 'mousedown' && event.button !== 0) return;
    clearTimeout(progressTimer);
    isDragging = true;
    startX = event.type === 'mousedown' ? event.pageX : event.touches[0].pageX;
    storySlidesContainer.addEventListener('mousemove', dragMove);
    storySlidesContainer.addEventListener('touchmove', dragMove);
    storySlidesContainer.addEventListener('mouseup', dragEnd);
    storySlidesContainer.addEventListener('touchend', dragEnd);
    storySlidesContainer.addEventListener('mouseleave', dragEnd);
}

function dragMove(event) {
    if (!isDragging) return;
    event.preventDefault();
    const currentX = event.type === 'mousemove' ? event.pageX : event.touches[0].pageX;
    const diffX = startX - currentX;
}

function dragEnd(event) {
    if(!isDragging) return;
    isDragging = false;

    //calculate the distance moved
    const endX = event.type.includes('mouse') ? event.pageX : event.changedTouches[0].pageX;
    const swipeDistance = startX - endX;

    //Remove temporary event listeners
    storySlidesContainer.removeEventListener('mousemove', dragMove);
    storySlidesContainer.removeEventListener('touchmove', dragMove);
    storySlidesContainer.removeEventListener('mouseup', dragEnd);
    storySlidesContainer.removeEventListener('touchend', dragEnd);
    storySlidesContainer.removeEventListener('mouseleave', dragEnd);

    //If a significant swipe was detected, navigate
    if (Math.abs(swipeDistance) > SWIPE_THRESHOLD) {
        if (swipeDistance > 0) {
            showStory(activeStoryIndex + 1, true); //Swipe left to go next
        } else {
            showStory(activeStoryIndex - 1, true); //Swipe right to go previous
        }
    } else {
        //Resume current story if no significant swipe
        showStory(activeStoryIndex, true);
    }
}

    //Navigation click handlers
    storySlidesContainer.addEventListener('click', (event) => {
        const target = event.target;
        const action = target.dataset.action;

        if (action === 'prev') {
            showStory(activeStoryIndex - 1, true);
        } else if (
            action === 'next') {
            showStory(activeStoryIndex + 1, true);
        }
    });
    //Modal close handler
    document.getElementById('storyViewerModal').addEventListener('hidden.bs.modal', () => {
        clearTimeout(progressTimer);
        activeStoryIndex = 0;
    });
    //Initialization
    document.addEventListener('DOMContentLoaded', () => {
    loadStories();
    renderStoryPreviews();
    });