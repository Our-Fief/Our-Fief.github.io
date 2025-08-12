async function loadProjects() {
  const response = await fetch('./data/projects.json');
  const projects = await response.json();
  const container = document.getElementById('project-list');
  
  projects.forEach(proj => {
    const article = document.createElement('article');
    article.className = 'project';
    
    const title = document.createElement('h3');
    title.textContent = proj.title;
    article.appendChild(title);
    
    const desc = document.createElement('p');
    desc.textContent = proj.description;
    article.appendChild(desc);
    
    container.appendChild(article);
  });
}

loadProjects();