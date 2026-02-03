from fastapi.middleware.cors import CORSMiddleware
from fastapi import FastAPI, Depends, HTTPException
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from sqlalchemy import Column, Integer, String, ForeignKey, create_engine
from sqlalchemy.orm import declarative_base, sessionmaker, Session, relationship
from passlib.context import CryptContext
from jose import jwt
from datetime import datetime, timedelta
from pydantic import BaseModel

# ---------- CONFIG ----------
SECRET_KEY = "secret123"
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60

DATABASE_URL = "sqlite:///./epic.db"

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False, "timeout": 30}
)
SessionLocal = sessionmaker(bind=engine)
Base = declarative_base()

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="login")

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------- MODELOS DB ----------

class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True)
    username = Column(String, unique=True)
    email = Column(String)
    password = Column(String)
    role = Column(String, default="user")

    posts = relationship("Post", back_populates="owner")

class Post(Base):
    __tablename__ = "posts"
    id = Column(Integer, primary_key=True)
    title = Column(String)
    content = Column(String)
    owner_id = Column(Integer, ForeignKey("users.id"))

    owner = relationship("User", back_populates="posts")
    comments = relationship("Comment", back_populates="post")

class Like(Base):
    __tablename__ = "likes"
    id = Column(Integer, primary_key=True)
    user_id = Column(Integer)
    post_id = Column(Integer)

class Comment(Base):
    __tablename__ = "comments"
    id = Column(Integer, primary_key=True)
    content = Column(String)
    user_id = Column(Integer, ForeignKey("users.id"))
    post_id = Column(Integer, ForeignKey("posts.id"))

    user = relationship("User")
    post = relationship("Post", back_populates="comments")

Base.metadata.create_all(bind=engine)

# ---------- SCHEMAS ----------

class PostCreate(BaseModel):
    title: str
    content: str

class CommentCreate(BaseModel):
    content: str

# ---------- HELPERS ----------

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def verify_password(plain, hashed):
    return pwd_context.verify(plain, hashed)

def hash_password(password):
    return pwd_context.hash(password)

def create_token(data: dict):
    expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    data.update({"exp": expire})
    return jwt.encode(data, SECRET_KEY, algorithm=ALGORITHM)

def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)):
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username = payload.get("sub")
    except:
        raise HTTPException(status_code=401)

    user = db.query(User).filter(User.username == username).first()
    if not user:
        raise HTTPException(status_code=401)
    return user

# ---------- AUTH ----------

@app.post("/register")
def register(username: str, email: str, password: str, db: Session = Depends(get_db)):
    user = User(
        username=username,
        email=email,
        password=hash_password(password)
    )
    db.add(user)
    db.commit()
    return {"message": "Usuario creado"}

@app.post("/login")
def login(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == form.username).first()
    if not user or not verify_password(form.password, user.password):
        raise HTTPException(status_code=401)

    token = create_token({"sub": user.username})
    return {"access_token": token, "token_type": "bearer"}

@app.get("/me")
def me(user: User = Depends(get_current_user)):
    return {
        "id": user.id,
        "username": user.username,
        "email": user.email,
        "role": user.role
    }

# ---------- POSTS ----------

@app.post("/posts")
def create_post(data: PostCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not data.title or not data.content:
        raise HTTPException(400)

    post = Post(
        title=data.title,
        content=data.content,
        owner_id=user.id
    )
    db.add(post)
    db.commit()
    db.refresh(post)
    return post

@app.delete("/posts/{post_id}")
def delete_post(post_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    post = db.query(Post).filter(Post.id == post_id).first()
    if not post:
        raise HTTPException(404)

    if post.owner_id != user.id and user.role != "admin":
        raise HTTPException(403)

    db.delete(post)
    db.commit()
    return {"message": "Post eliminado"}

@app.get("/posts")
def all_posts(db: Session = Depends(get_db)):
    posts = db.query(Post).all()
    return [
        {
            "id": p.id,
            "title": p.title,
            "content": p.content,
            "author": p.owner.username
        }
        for p in posts
    ]

@app.get("/my-posts")
def my_posts(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return db.query(Post).filter(Post.owner_id == user.id).all()


# ---------- LIKES ----------

@app.post("/posts/{post_id}/like")
def toggle_like(post_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    existing = db.query(Like).filter(
        Like.user_id == user.id,
        Like.post_id == post_id
    ).first()

    if existing:
        db.delete(existing)
        db.commit()
        return {"message": "Unliked"}

    like = Like(user_id=user.id, post_id=post_id)
    db.add(like)
    db.commit()
    return {"message": "Liked"}




# ---------- COMMENTS ----------

@app.post("/posts/{post_id}/comments")
def add_comment(post_id: int, data: CommentCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not data.content:
        raise HTTPException(400)

    comment = Comment(
        content=data.content,
        user_id=user.id,
        post_id=post_id
    )
    db.add(comment)
    db.commit()
    db.refresh(comment)
    return comment

@app.get("/posts/{post_id}/comments")
def get_comments(post_id: int, db: Session = Depends(get_db)):
    comments = db.query(Comment).filter(Comment.post_id == post_id).all()

    return [
        {
            "id": c.id,
            "content": c.content,
            "user": c.user.username
        }
        for c in comments
    ]

@app.delete("/comments/{comment_id}")
def delete_comment(comment_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    comment = db.query(Comment).filter(Comment.id == comment_id).first()
    if not comment:
        raise HTTPException(404)

    if comment.user_id != user.id and user.role != "admin":
        raise HTTPException(403)

    db.delete(comment)
    db.commit()
    return {"message": "Comentario eliminado"}
