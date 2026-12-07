
# ShopSphere

Full-stack e-commerce application.

## Technology

- Angular 22
- ASP.NET Core Web API (.NET 10)
- MongoDB 8
- Stripe
- Microsoft Entra ID

## Development

### Start MongoDB

docker compose -f infrastructure/docker-compose.yml up -d

### Start Backend

cd backend/ShopSphere.Api
dotnet restore
dotnet run

### Start Frontend

cd frontend/shopsphere-ui
npm install
ng serve --proxy-config proxy.conf.json

## URLs

Frontend: http://localhost:4200
Backend: http://localhost:5080
Swagger: http://localhost:5080/swagger
