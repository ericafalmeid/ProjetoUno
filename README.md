# Juno

**A backend API for the UNO card game.**

---

## Table of Contents
- [Project Description](#-project-description)
- [Problem It Solves](#-problem-it-solves)
- [Value Proposition](#-value-proposition)
- [Target Audience](#-target-audience)
- [Technologies and Architecture](#-technologies-and-architecture)
  - [Backend](#backend)
  - [Frontend](#frontend)
  - [Database](#database)
  - [Infrastructure](#infrastructure)
  - [Security](#security)
  - [Testing](#testing)
- [REST API](#-rest-api)
- [Installation and Local Setup Guide](#-installation-and-local-setup-guide)
- [Quick Start](#-quick-start)
- [Request Examples](#-request-examples)
- [Postman Collection](#-postman-collection)
- [Contributors](#-contributors)

---

## Project Description
**Juno** is a backend API developed for the **UNO** game, built with **NestJS**, **Prisma**, and **PostgreSQL**.  
The project is **finished** and provides a scalable, organized, and ready-to-use foundation for games and educational applications.

---

## Problem It Solves
There was no robust, organized, and scalable backend implementation for the UNO game, making it difficult to develop interactive and collaborative applications.

---

## Value Proposition
Allow players to create, manage, and participate in UNO matches through a **robust** and modern API.

---

## Target Audience
- Backend developers who want to study best practices.  
- Teachers and evaluators in programming courses.  
- Players interested in contributing to the project.  

---

## Technologies and Architecture

### Backend
- **Language:** TypeScript  
- **Framework:** NestJS  
- **Key Libraries:** Prisma, JWT, Class-Validator, Docker  
- **Architecture Style:** Modular REST API with NestJS  

### Frontend
- **Not applicable** (backend-only project)  

### Database
- **Database:** PostgreSQL  
- **ORM:** Prisma ORM  
- **Migrations:** Prisma Migrate  

### Infrastructure
- **Containerization:** Docker  
- **Orchestration:** Docker Compose  

### Security
- **Authentication:** JWT (JSON Web Tokens)  
- **Permission Control:** player-based actions  
- **Secrets Management:** `.env`  

### Testing
- **Frameworks:** Jest, Supertest  
- **Coverage:** 70.73%  
- **Run tests:**  
  ```bash
  npm run test
  ```

---

## REST API
- **Base URL:** `http://localhost:3000/api`  
- **Authentication:** `Bearer <JWT>`  

### Main Endpoints

#### User Registration
- **POST** `/auth/register`  
- **Request:**  
  ```json
  { "email": "player@email.com", "password": "123456" }
  ```
- **Response:**  
  ```json
  { "id": 1, "email": "player@email.com" }
  ```
- **Status Codes:** 201, 400, 409  

#### Match Creation
- **POST** `/matches`  
- **Request:**  
  ```json
  { "title": "Friends Match", "maxPlayers": 4 }
  ```
- **Response:**  
  ```json
  { "id": 1, "title": "Friends Match", "status": "waiting" }
  ```
- **Status Codes:** 201, 400, 401  

---

## Installation and Local Setup Guide

### Prerequisites
- Node.js 20  
- NestJS CLI  
- PostgreSQL 16  
- Docker (optional)  
- Prisma CLI  

### Environment Variables (`.env`)
```env
PORT=3000
DATABASE_URL=postgresql://user:pass@localhost:5432/juno?schema=public
JWT_SECRET=super-secret-key
```

### Installation Steps
```bash
# Clone the repository
git clone https://github.com/your-org/juno.git
cd juno

# Install dependencies
npm install

# Configure .env
cp .env.example .env

# Apply migrations
npx prisma migrate dev

# Generate Prisma client
npx prisma generate
```
### Code Formatting
```bash
# Formats the code
npm run format
```

### Running Locally
```bash
# Development mode
npm run start:dev

# Or with Docker
docker compose up --build
```
---

## Quick Start
1. Register a new user  
2. Log in and obtain a JWT token  
3. Create or join a match  
4. Play following the official UNO rules  

---

## Request Examples

### Login via cURL
```bash
curl -X POST http://localhost:3000/api/auth/login   -d '{"email":"player@email.com","password":"123456"}'   -H "Content-Type: application/json"
```

---

## Contributors
**Juno Team**:
- **Samuel** – Backend Developer  
- **Erica** – Backend Developer  
- **Eugenio** – Backend Developer  
- **Akyssa** – Backend Developer  

f