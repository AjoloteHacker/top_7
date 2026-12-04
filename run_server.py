import uvicorn

if __name__ == "__main__":
    print("Iniciando Top 7 Web + Swagger API...")
    print(" -> Pagina Web: http://127.0.0.1:8000/")
    print(" -> Swagger UI: http://127.0.0.1:8000/docs")
    uvicorn.run("backend.app:app", host="127.0.0.1", port=8000, reload=False)
