from django.contrib import admin
from django.urls import path
from django.contrib.auth import views as av
from inqapp import views
from django.conf import settings
from django.conf.urls.static import static
urlpatterns = [
 path("admin/", admin.site.urls),
 path("", views.home, name="home"),
 path("signup/", views.signup, name="signup"),
 path("signin/", views.signin, name="signin"),
 path("login/", views.signin, name="login"),
 path("logout/", av.LogoutView.as_view(), name="logout"),
 path("profile/", views.profile, name="profile"),
 path("inquest/", views.question, name="inquest"),
 path("leaderboard/", views.leaderboard, name="leaderboard"),
 path("contact-us/", views.contact, name="contact"),
 path("password-reset/", av.PasswordResetView.as_view(template_name="registration/password_reset_form.html"), name="password_reset"),
 path("password-reset/done/", av.PasswordResetDoneView.as_view(template_name="registration/password_reset_done.html"), name="password_reset_done"),
 path("password-change/", av.PasswordChangeView.as_view(template_name="registration/password_change_form.html"), name="password_change"),
 path("password-change/done/", av.PasswordChangeDoneView.as_view(template_name="registration/password_change_done.html"), name="password_change_done"),
]
if settings.DEBUG:
    urlpatterns += static(
        settings.MEDIA_URL,
        document_root=settings.MEDIA_ROOT
    )